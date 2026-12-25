<?php

namespace App\Poolside;

use App\Services\Poolside;
use Filament\Pages\Page;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Livewire\Attributes\Locked;

abstract class PoolPage extends Page
{
    protected string $view = 'poolside';

    #[Locked]
    public ?int $groupId = null;

    public function mount(): void
    {
        $this->groupId = app(Poolside::class)->group()?->id;
    }

    protected static string $layout = 'poolside-layout';

    public function record(string $action, array $data): ?string
    {
        abort_unless(in_array($action, ['deposit', 'spend', 'borrow', 'create', 'repay', 'approve', 'decline', 'cancel', 'switch'], true), 403);
        try {
            if (in_array($action, ['switch', 'repay', 'approve', 'decline', 'cancel'])) {
                validator($data, ['id' => 'required|integer'])->validate();
            }
            if (! $this->groupId && ! in_array($action, ['switch', 'create'])) {
                return 'Select your group first.';
            }
            app(Poolside::class)->run($action, $data, $this->groupId);
        } catch (ValidationException $exception) {
            return $exception->getMessage();
        }

        return null;
    }

    protected function getViewData(): array
    {
        $pool = app(Poolside::class);
        $uid = auth()->id();
        $current = $pool->group()?->id;
        $friends = DB::table('pool_friends')->join('users', 'friend_id', '=', 'users.id')
            ->where('user_id', $uid)->pluck('users.name', 'friend_id');
        $users = [$uid => auth()->user()->name] + $friends->all();
        $groups = [];
        $date = fn ($row) => Carbon::parse($row->created_at)->timezone('Asia/Manila')->toDateString();
        foreach ($pool->groups() as $group) {
            $members = $pool->members($group->id);
            $users += $members->all();
            $selected = $group->id === $current;
            $rows = fn ($table) => DB::table($table)->where('group_id', $group->id);
            $manager = $group->owner === $uid || $group->treasurer;
            $entriesQuery = $rows('pool_entries');
            $loanQuery = $rows('pool_loans');
            $eventsQuery = $rows('pool_events');
            if (! $manager) {
                $entriesQuery->where('user_id', $uid);
                $loanQuery->where(fn ($q) => $q->where('borrower', $uid)->orWhere('lender', $uid));
                $eventsQuery->where(fn ($q) => $q->where('user_id', $uid)->orWhereNotNull('type'));
            }
            if ($selected) {
                // Retain names for settled records after a member leaves.
                $users += DB::table('pool_members')->join('users', 'users.id', '=', 'user_id')->where('group_id', $current)->pluck('users.name', 'user_id')->all();
            }
            $groups[] = [
                'manager' => $manager, 'picture' => $group->picture,
                'role' => $group->owner === $uid ? 'Owner' : ($group->treasurer ? 'Treasurer' : 'Member'),
                'id' => $group->id, 'name' => $group->name, 'owner' => $group->owner,
                'members' => $members->keys(), 'cash' => $rows('pool_entries')->sum('amount'),
                'tx' => $selected ? $entriesQuery->orderBy('id')->get()->map(fn ($row) => [
                    'd' => $date($row), 'u' => $row->user_id, 'n' => $row->amount, 'type' => $row->type, 'note' => $row->note,
                ]) : [],
                'loans' => $selected ? $loanQuery->latest('id')->get(['id', 'borrower as u', 'lender as l', 'principal', 'own', 'status', 'due', 'note', 'paid']) : [],
                'log' => $selected ? $eventsQuery->latest('id')->get()->map(fn ($row) => [$date($row), $row->user_id, $row->note]) : [],
            ];
        }

        $group = collect($groups)->firstWhere('id', $current);
        $members = collect($group['members'] ?? []);
        $entries = collect($group['tx'] ?? []);
        $loans = collect($group['loans'] ?? []);
        foreach ($loans as $loan) {
            $loan->debt = Poolside::debt($loan);
        }

        $balances = $entries->groupBy('u')->map(fn ($rows) => $rows->sum('n'));
        $debts = $loans->groupBy('u')->map(fn ($rows) => $rows->sum('debt'));
        $page = Str::kebab(class_basename(static::class));
        $money = fn ($amount) => '₱'.number_format($amount);
        $formatDate = fn ($day) => Carbon::parse($day)->format('M j, Y');
        $today = today('Asia/Manila');

        // Paginate only authorized rows. Dashboard cards still use the complete ledger.
        $history = null;
        if (in_array($page, ['history', 'activity-log'])) {
            $records = $page === 'history' ? $entries->reverse() : collect($group['log'] ?? []);
            $number = min(max(1, request()->integer('page', 1)), max(1, (int) ceil($records->count() / 12)));
            $history = new LengthAwarePaginator($records->forPage($number, 12), $records->count(), 12, $number, ['path' => url('/poolside/'.$page)]);
        }
        $requests = DB::table('pool_friend_requests')->where('recipient_id', $uid)->where('status', 'pending')->count();
        $invites = DB::table('pool_invitations')->where('recipient_id', $uid)->where('status', 'pending')->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))->count();

        return compact('history', 'requests', 'invites', 'uid', 'users', 'friends', 'groups', 'group', 'members', 'entries',
            'loans', 'balances', 'debts', 'page', 'money', 'formatDate', 'today');
    }
}
