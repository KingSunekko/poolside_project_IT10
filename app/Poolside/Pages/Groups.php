<?php

namespace App\Poolside\Pages;

use App\Poolside\PoolPage;
use App\Services\GroupAccess;
use App\Services\GroupInvitations;
use App\Services\GroupMembership;
use App\Services\Poolside;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Livewire\Attributes\Locked;
use Livewire\WithFileUploads;

class Groups extends PoolPage
{
    use WithFileUploads;

    protected static ?int $navigationSort = 5;

    public string $panel = 'groups';

    public string $memberSearch = '';

    public string $search = '';

    public string $category = '';

    public string $role = '';

    public string $sort = 'Newest';

    public bool $grid = true;

    public int $number = 1;

    public array $settings = [];

    public $picture;

    public bool $allowCode = false;

    public bool $removePicture = false;

    public string $code = '';

    public string $expiry = '';

    public array $recipients = [];

    public string $usernames = '';

    public string $message = '';

    public string $notice = '';

    #[Locked]
    public ?array $preview = null;

    #[Locked]
    public ?int $detailId = null;

    public function mount(): void
    {
        parent::mount();
        $this->show(request()->string('panel', 'groups')->toString());
    }

    public function show(string $panel, ?int $id = null): void
    {
        $this->resetValidation();
        $this->reset('allowCode', 'memberSearch', 'notice', 'preview', 'settings', 'picture', 'removePicture', 'recipients', 'message', 'usernames', 'expiry', 'code');
        $this->detailId = $id;
        $this->panel = in_array($panel, ['groups', 'archived', 'create', 'join', 'invitations'], true) ? $panel : 'groups';
        if ($id && GroupAccess::member($id, auth()->id())) {
            $this->panel = in_array($panel, ['overview', 'members', 'transactions', 'activity', 'settings'], true) ? $panel : 'overview';
            $group = DB::table('pool_groups')->find($id);
            $this->settings = collect($group)->only(['name', 'description', 'category', 'privacy', 'goal', 'member_limit'])->all();
            if ($group->code_expires_at && $group->owner === auth()->id()) {
                $this->expiry = Carbon::parse($group->code_expires_at)->timezone('Asia/Manila')->toDateString();
            }
        } else {
            $this->detailId = null;
        }
        $this->number = 1;
    }

    public function saveGroup(): void
    {
        $fields = collect($this->settings)->only(['name', 'description', 'category', 'privacy', 'goal', 'member_limit'])->all();
        if ($this->picture || $this->removePicture) {
            $fields['picture'] = $this->picture;
        }
        $service = app(GroupMembership::class);
        if ($this->detailId) {
            $id = $this->detailId;
            $service->edit(auth()->id(), $id, $fields);
        } else {
            $id = DB::transaction(function () use ($service, $fields): int {
                $id = $service->create(auth()->id(), $fields);
                if ($this->allowCode && ($fields['privacy'] ?? 'Private') === 'Private') {
                    app(GroupInvitations::class)->configure(auth()->id(), $id, 'generate');
                }

                return $id;
            });
            app(Poolside::class)->run('switch', ['id' => $id]);
            $this->groupId = $id;
        }
        $this->show('overview', $id);
        $this->notice = 'Group saved.';
    }

    public function membership(string $action, ?int $target = null): void
    {
        abort_unless($this->detailId, 403);
        app(GroupMembership::class)->change(auth()->id(), $this->detailId, $action, $target);
        if (in_array($action, ['leave', 'archive', 'restore'], true)) {
            $this->show($action === 'archive' ? 'archived' : 'groups');
            $this->groupId = app(Poolside::class)->group()?->id;
        }
        $this->notice = 'Group updated.';
    }

    public function invite(): void
    {
        abort_unless($this->detailId, 403);
        $this->validate(['recipients' => 'array|max:30', 'recipients.*' => 'integer', 'usernames' => 'max:900', 'message' => 'max:500']);
        $names = collect(preg_split('/[\\s,]+/', strtolower($this->usernames), -1, PREG_SPLIT_NO_EMPTY))->map(fn (string $name): string => ltrim($name, '@'))->unique();
        $ids = DB::table('users')->whereIn('username', $names)->pluck('id');
        GroupAccess::check($names->count() === $ids->count(), 'Check each username.');
        $targets = $ids->merge($this->recipients)->unique();
        GroupAccess::check($targets->count() >= 1 && $targets->count() <= 30, 'Choose 1 to 30 recipients.');
        DB::transaction(function () use ($targets): void {
            foreach ($targets as $target) {
                app(GroupInvitations::class)->send(auth()->id(), $this->detailId, (int) $target, $this->message);
            }
        });
        $this->reset('recipients', 'usernames', 'message');
        $this->notice = 'Invitation sent.';
    }

    public function respond(int $id, string $action): void
    {
        app(GroupInvitations::class)->respond(auth()->id(), $id, $action);
        $this->groupId = app(Poolside::class)->group()?->id;
        $this->notice = 'Invitation updated.';
    }

    public function configure(string $action): void
    {
        abort_unless($this->detailId, 403);
        app(GroupInvitations::class)->configure(auth()->id(), $this->detailId, $action, $this->expiry);
        $this->show('settings', $this->detailId);
        $this->notice = 'Code settings saved.';
    }

    public function checkCode(bool $join = false): void
    {
        $result = app(GroupInvitations::class)->byCode(auth()->id(), $this->code, $join, $this->preview['id'] ?? null);
        if ($join) {
            $this->show('overview', $result['id']);
            $this->groupId = app(Poolside::class)->group()?->id;
            $this->notice = 'You joined the group.';
        } else {
            $this->preview = $result;
        }
    }

    protected function getViewData(): array
    {
        $data = parent::getViewData();
        $uid = auth()->id();
        $all = DB::table('pool_groups as g')->join('pool_members as m', 'm.group_id', '=', 'g.id')
            ->whereNull('m.left_at')->where('m.user_id', $uid)->select('g.*', 'm.treasurer')
            ->selectSub(DB::table('pool_members')->selectRaw('count(*)')->whereColumn('group_id', 'g.id')->whereNull('left_at'), 'size')
            ->selectSub(DB::table('pool_entries')->selectRaw('coalesce(sum(amount),0)')->whereColumn('group_id', 'g.id'), 'cash')
            ->selectSub(DB::table('pool_entries')->selectRaw('coalesce(sum(amount),0)')->whereColumn('group_id', 'g.id')->where('user_id', $uid), 'personal')
            ->orderByDesc('g.id')->get();
        foreach ($all as $item) {
            $item->role = $item->owner === $uid ? 'Owner' : ($item->treasurer ? 'Treasurer' : 'Member');
        }
        $detail = $all->firstWhere('id', $this->detailId);
        $directory = $all->filter(fn (object $item): bool => (bool) $item->archived_at === ($this->panel === 'archived')
            && (! $this->role || $item->role === $this->role) && (! $this->category || $item->category === $this->category)
            && str_contains(mb_strtolower($item->name), mb_strtolower(trim($this->search))));
        $directory = match ($this->sort) {
            'Oldest' => $directory->reverse(),
            'Name' => $directory->sortBy('name', SORT_NATURAL | SORT_FLAG_CASE),
            'Savings' => $directory->sortByDesc('cash'),
            'Members' => $directory->sortByDesc('size'),
            default => $directory,
        };
        $pending = DB::table('pool_invitations as i')->where('i.status', 'pending')->where('i.expires_at', '>', now());
        $incoming = (clone $pending)->join('pool_groups as g', 'g.id', '=', 'i.group_id')->join('users as u', 'u.id', '=', 'i.sender_id')->where('i.recipient_id', $uid)->whereNull('g.archived_at')->select('i.id', 'i.message', 'g.name', 'g.picture', 'u.name as sender', 'i.created_at', 'i.expires_at')
            ->selectSub(DB::table('pool_members')->selectRaw('count(*)')->whereColumn('group_id', 'g.id')->whereNull('left_at'), 'size')->orderByDesc('i.id')->get();
        $data['activeGroups'] = $all->whereNull('archived_at');
        if ($detail) {
            $manager = $detail->role !== 'Member';
            $people = GroupAccess::members($detail->id)->join('users', 'users.id', '=', 'user_id')->get(['users.id', 'users.name', 'users.username', 'users.avatar', 'users.active', 'treasurer', 'joined_at']);
            $data += compact('manager', 'people');
            if ($this->panel === 'members') {
                $query = mb_strtolower(trim($this->memberSearch));
                $data['matchingMembers'] = $people->filter(fn (object $person): bool => str_contains(mb_strtolower($person->name.' @'.$person->username), $query));
                $data['contributions'] = DB::table('pool_entries')->where('group_id', $detail->id)->where('type', 'Deposit')
                    ->when(! $manager, fn ($q) => $q->where('user_id', $uid))->selectRaw('user_id, sum(amount) as total')->groupBy('user_id')->pluck('total', 'user_id');
            }
            if ($manager) {
                $data['outgoing'] = $pending->join('users as u', 'u.id', '=', 'i.recipient_id')->where('i.group_id', $detail->id)->get(['i.id', 'u.name']);
            }
            foreach (['transactions', 'activity'] as $tab) {
                if ($this->panel !== 'overview' && $this->panel !== $tab) {
                    continue;
                }
                $activity = $tab === 'activity';
                $data['groupRecords'][$tab] = DB::table($activity ? 'pool_events' : 'pool_entries')->join('users', 'users.id', '=', 'user_id')
                    ->where('group_id', $detail->id)->when(! $manager && ! $activity, fn ($q) => $q->where('user_id', $uid))
                    ->when(! $manager && $activity, fn ($q) => $q->where(fn ($q) => $q->whereNotNull('type')->orWhere('user_id', $uid)))
                    ->select($activity ? 'pool_events.*' : 'pool_entries.*', 'users.name')->orderByDesc($activity ? 'pool_events.id' : 'pool_entries.id')->when($this->panel === 'overview', fn ($q) => $q->limit(5))->get();
            }
        }

        return $data + compact('all', 'directory', 'detail', 'incoming') + ['categories' => GroupMembership::CATEGORIES];
    }
}
