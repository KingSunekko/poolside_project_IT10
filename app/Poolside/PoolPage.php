<?php

namespace App\Poolside;

use App\Services\Poolside;
use Filament\Pages\Page;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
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
        abort_unless(in_array($action, ['deposit', 'spend', 'borrow', 'create', 'add', 'friend', 'repay', 'approve', 'decline', 'cancel', 'switch'], true), 403);
        try {
            if (in_array($action, ['switch', 'repay', 'approve', 'decline', 'cancel'])) {
                validator($data, ['id' => 'required|integer'])->validate();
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
            $groups[] = [
                'id' => $group->id, 'name' => $group->name, 'owner' => $group->owner,
                'members' => $members->keys(), 'cash' => $rows('pool_entries')->sum('amount'),
                'tx' => $selected ? $rows('pool_entries')->orderBy('id')->get()->map(fn ($row) => [
                    'd' => $date($row), 'u' => $row->user_id, 'n' => $row->amount, 'type' => $row->type, 'note' => $row->note,
                ]) : [],
                'loans' => $selected ? $rows('pool_loans')->latest('id')->get(['id', 'borrower as u', 'lender as l', 'principal', 'own', 'status', 'due', 'note', 'paid']) : [],
                'log' => $selected ? $rows('pool_events')->latest('id')->get()->map(fn ($row) => [$date($row), $row->user_id, $row->note]) : [],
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
        $page = \Illuminate\Support\Str::kebab(class_basename(static::class));
        $money = fn ($amount) => '₱'.number_format($amount);
        $formatDate = fn ($day) => Carbon::parse($day)->format('M j, Y');
        $today = today('Asia/Manila');

        return compact('uid', 'users', 'friends', 'groups', 'group', 'members', 'entries',
            'loans', 'balances', 'debts', 'page', 'money', 'formatDate', 'today');
    }
}
