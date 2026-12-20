<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class Poolside
{
    public function groups()
    {
        return DB::table('pool_groups as g')->join('pool_members as m', 'g.id', '=', 'm.group_id')->where('m.user_id', auth()->id())->orderBy('g.id')->get('g.*');
    }

    public function group()
    {
        $groups = $this->groups();

        return $groups->firstWhere('id', session('pool.'.auth()->id())) ?? $groups->first();
    }

    public function members($id)
    {
        return DB::table('pool_members')->join('users', 'users.id', '=', 'user_id')->where('group_id', $id)->pluck('users.name', 'users.id');
    }

    public static function debt($loan): int
    {
        if ($loan->status !== 'Active') {
            return 0;
        }
        $days = max(0, today('Asia/Manila')->diffInDays($loan->due, false) * -1);

        return $loan->principal + 500 * (int) $days - $loan->paid;
    }

    private function check($ok, $message): void
    {
        if (! $ok) {
            throw ValidationException::withMessages(['pool' => $message]);
        }
    }

    public function run(string $action, array $data, ?int $expected = null): void
    {
        $uid = auth()->id();
        abort_unless($uid, 403);
        $target = null;
        $amount = 0;
        $key = 'pool.'.$uid;
        if ($action === 'switch') {
            $this->check($this->groups()->contains('id', $data['id']), 'Select your own group.');
            session([$key => (int) $data['id']]);

            return;
        }
        if (in_array($action, ['add', 'friend'])) {
            validator($data, ['email' => 'required|email'])->validate();
            $target = DB::table('users')->where('email', $data['email'])->first();
            $this->check($target && $target->id !== $uid, 'Enter another registered member’s email.');
            if ($action === 'friend') {
                DB::table('pool_friends')->insertOrIgnore(['user_id' => $uid, 'friend_id' => $target->id]);

                return;
            }
        }
        if (in_array($action, ['deposit', 'spend', 'borrow', 'repay'])) {
            validator($data, ['amount' => 'required|integer|min:1|max:1000000000'])->validate();
            $amount = (int) $data['amount'];
        }
        $gid = DB::transaction(function () use ($action, $data, $uid, $expected, $target, $amount) {
            if ($action === 'create') {
                validator($data, ['name' => 'required|string|max:80'])->validate();
                $id = DB::table('pool_groups')->insertGetId(['name' => $data['name'], 'owner' => $uid]);
                DB::table('pool_members')->insert(['group_id' => $id, 'user_id' => $uid]);
                $message = 'Created group';
            } else {
                $id = $this->group()?->id;
                $this->check($id && (! $expected || $expected === $id), 'Select the group again.');
                $group = DB::table('pool_groups')->where('id', $id)->lockForUpdate()->first();
                $members = $this->members($id);
                $this->check($members->has($uid), 'Membership required.');
                $balance = fn ($user) => DB::table('pool_entries')->where(['group_id' => $id, 'user_id' => $user])->sum('amount');
                $entry = fn ($user, $type, $value, $note) => DB::table('pool_entries')->insert(['group_id' => $id, 'user_id' => $user, 'amount' => $value, 'type' => $type, 'note' => $note, 'created_at' => now()]);
                $today = today('Asia/Manila')->toDateString();
                switch ($action) {
                    case 'add':
                        $this->check($group->owner === $uid && ! $members->has($target->id), 'Only the owner can add a new member.');
                        DB::table('pool_members')->insert(['group_id' => $id, 'user_id' => $target->id]);
                        $message = "Added {$target->name}";
                        break;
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
                        $this->check($lender !== $uid && $members->has($lender) && $balance($lender) >= $principal, 'Choose another group member with enough savings.');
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
            }
            DB::table('pool_events')->insert(['group_id' => $id, 'user_id' => $uid, 'note' => $message, 'created_at' => now()]);

            return $id;
        });
        session([$key => $gid]);
    }
}
