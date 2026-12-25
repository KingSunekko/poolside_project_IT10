<?php

namespace App\Services;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class Poolside
{
    public function groups(): Collection
    {
        return DB::table('pool_groups as g')->join('pool_members as m', 'g.id', '=', 'm.group_id')->where('m.user_id', auth()->id())->whereNull('m.left_at')->whereNull('g.archived_at')->orderBy('g.id')->get(['g.*', 'm.treasurer']);
    }

    public function group(): ?object
    {
        $groups = $this->groups();

        return $groups->firstWhere('id', DB::table('users')->where('id', auth()->id())->value('last_group_id')) ?? $groups->first();
    }

    public function members(int $id): Collection
    {
        return DB::table('pool_members')->join('users', 'users.id', '=', 'user_id')->where('group_id', $id)->whereNull('left_at')->pluck('users.name', 'users.id');
    }

    public static function debt(object $loan): int
    {
        if ($loan->status !== 'Active') {
            return 0;
        }
        $days = max(0, today('Asia/Manila')->diffInDays($loan->due, false) * -1);

        return $loan->principal + 500 * (int) $days - $loan->paid;
    }

    private function check(mixed $ok, string $message): void
    {
        if (! $ok) {
            throw ValidationException::withMessages(['pool' => $message]);
        }
    }

    public function run(string $action, array $data, ?int $expected = null): void
    {
        $uid = auth()->id();
        abort_unless($uid, 403);
        $this->check(DB::table('users')->where('id', $uid)->where('active', true)->exists(), 'Account unavailable.');
        $this->check(in_array($action, ['switch', 'create', 'deposit', 'spend', 'borrow', 'repay', 'approve', 'decline', 'cancel'], true), 'Unsupported action.');
        $amount = 0;
        if ($action === 'switch') {
            $this->check($this->groups()->contains('id', $data['id']), 'Select your own group.');
            DB::table('users')->where('id', $uid)->update(['last_group_id' => (int) $data['id']]);

            return;
        }
        if ($action === 'create') {
            $id = app(GroupMembership::class)->create($uid, $data);
            $this->run('switch', ['id' => $id]);

            return;
        }
        if (in_array($action, ['deposit', 'spend', 'borrow', 'repay'])) {
            validator($data, ['amount' => 'required|integer|min:1|max:1000000000'])->validate();
            $amount = (int) $data['amount'];
        }
        DB::transaction(function () use ($action, $data, $uid, $expected, $amount) {
            $id = $this->group()?->id;
            $this->check($id && (! $expected || $expected === $id), 'Select the group again.');
            $group = DB::table('pool_groups')->where('id', $id)->lockForUpdate()->first();
            $this->check($group && ! $group->archived_at, 'Archived groups are read-only.');
            $members = $this->members($id);
            $this->check($members->has($uid), 'Membership required.');
            $balance = fn ($user) => DB::table('pool_entries')->where(['group_id' => $id, 'user_id' => $user])->sum('amount');
            $entry = fn ($user, $type, $value, $note) => DB::table('pool_entries')->insert(['group_id' => $id, 'user_id' => $user, 'amount' => $value, 'type' => $type, 'note' => $note, 'created_at' => now()]);
            $today = today('Asia/Manila')->toDateString();
            switch ($action) {
                case 'deposit':
                    $entry($uid, 'Deposit', $amount, 'Savings contribution');
                    $message = "Contributed ₱$amount";
                    break;
                case 'borrow':
                case 'spend':
                    validator($data, ['note' => 'required|string|max:200'])->validate();
                    $note = $data['note'];
                    $own = $action === 'spend' ? min($balance($uid), $amount) : 0;
                    $principal = $amount - $own;
                    if (! $principal) {
                        $entry($uid, 'Expense', -$amount, $note);
                        $message = "Spent ₱$amount · $note";
                        break;
                    }
                    validator($data, ['lender' => 'required|integer', 'due' => "required|date_format:Y-m-d|after:$today"])->validate();
                    $lender = (int) $data['lender'];
                    $this->check($lender !== $uid && $members->has($lender) && DB::table('users')->where('id', $lender)->where('active', true)->exists() && $balance($lender) >= $principal, 'Choose another group member with enough savings.');
                    $loanId = DB::table('pool_loans')->insertGetId(compact('principal', 'own', 'note', 'lender') + ['borrower' => $uid, 'group_id' => $id, 'due' => $data['due'], 'created_at' => now(), 'updated_at' => now()]);
                    $message = "Requested ₱$principal · Loan #$loanId";
                    break;
                default:
                    $loan = DB::table('pool_loans')->where('group_id', $id)->where('id', $data['id'])->lockForUpdate()->first();
                    $this->check($loan, 'Unknown request.');
                    $paid = $loan->paid;
                    if ($action === 'repay') {
                        $this->check($uid === $loan->borrower && $amount <= self::debt($loan), 'Check the borrower and outstanding amount.');
                        $entry($loan->lender, 'Repayment', $amount, "Loan #$loan->id · $loan->note");
                        $status = $amount === self::debt($loan) ? 'Paid' : 'Active';
                        $paid += $amount;
                        $message = "Repaid ₱$amount";
                    } else {
                        $this->check($loan->status === 'Pending' && match ($action) {
                            'approve','decline' => $uid === $loan->lender,'cancel' => $uid === $loan->borrower,default => false
                        }, 'This decision is unavailable.');
                        $status = match ($action) {
                            'approve' => 'Active','cancel' => 'Cancelled','decline' => 'Declined'
                        };
                        if ($action === 'approve') {
                            $this->check(GroupAccess::member($id, $loan->borrower), 'The borrower must be an active member.');
                            $this->check($loan->due >= $today && $balance($loan->lender) >= $loan->principal && $balance($loan->borrower) >= $loan->own, 'The due date passed or available funds changed.');
                            if ($loan->own) {
                                $entry($loan->borrower, 'Expense', -$loan->own, $loan->note);
                            }
                            $entry($uid, 'Loan out', -$loan->principal, "Loan #$loan->id · $loan->note");
                        }
                        $message = $status;
                    }
                    DB::table('pool_loans')->where('id', $loan->id)->update(compact('status', 'paid') + ['updated_at' => now()]);
                    $message .= " · Loan #$loan->id";
            }
            DB::table('pool_events')->insert(['group_id' => $id, 'user_id' => $uid, 'note' => $message, 'created_at' => now()]);

        });
    }
}
