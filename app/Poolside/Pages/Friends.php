<?php

namespace App\Poolside\Pages;

use App\Poolside\PoolPage;
use App\Services\Friendships;
use App\Services\GroupInvitations;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Livewire\Attributes\Url;
use Livewire\WithPagination;

class Friends extends PoolPage
{
    use WithPagination;

    protected static ?int $navigationSort = 6;

    #[Url]
    public string $friendTab = 'all';

    public string $friendSearch = '';

    public function updatedFriendTab(): void
    {
        $this->resetPage();
    }

    public function updatedFriendSearch(): void
    {
        $this->resetPage();
    }

    public function changeFriend(int $other, string $action): void
    {
        $this->resetValidation();
        app(Friendships::class)->change(auth()->id(), $other, $action);
        $this->resetPage();
    }

    public function inviteFriend(int $other, int $group): void
    {
        $this->resetValidation();
        if (! DB::table('pool_friends')->where('user_id', auth()->id())->where('friend_id', $other)->exists()) {
            throw ValidationException::withMessages(['friend' => 'Select an existing friend.']);
        }
        app(GroupInvitations::class)->send(auth()->id(), $group, $other);
        session()->flash('friendInvite', 'Group invitation sent.');
    }

    protected function getViewData(): array
    {
        $base = parent::getViewData();
        $uid = auth()->id();
        $pending = DB::table('pool_friend_requests')->where('status', 'pending');
        $incoming = (clone $pending)->where('recipient_id', $uid)->pluck('sender_id');
        $outgoing = $pending->where('sender_id', $uid)->pluck('recipient_id');
        $connected = $base['friends']->keys();
        $directory = DB::table('users')->where('id', '!=', $uid);
        match ($this->friendTab) {
            'find' => $directory->where('active', true),
            'incoming' => $directory->whereIn('id', $incoming),
            'sent' => $directory->whereIn('id', $outgoing),
            default => $directory->whereIn('id', $connected),
        };
        $term = '%'.ltrim(trim($this->friendSearch), '@').'%';
        $people = $directory->where(fn ($query) => $query->where('name', 'like', $term)->orWhere('username', 'like', $term))
            ->orderBy('name')->orderBy('id')->simplePaginate(12, ['id', 'name', 'username', 'avatar']);
        $ids = $people->pluck('id');
        $mutual = DB::table('pool_friends')->join('users', 'users.id', 'friend_id')
            ->whereIn('user_id', $ids)->whereIn('friend_id', $connected)->get(['user_id', 'name'])->groupBy('user_id');
        $groups = DB::table('pool_members as m')->join('pool_groups as g', 'g.id', 'm.group_id')
            ->where('m.user_id', $uid)->whereNull('m.left_at')->whereNull('g.archived_at')
            ->select(['g.id', 'g.name', 'g.owner', 'm.treasurer', 'g.member_limit'])
            ->selectSub(DB::table('pool_members')->selectRaw('count(*)')->whereColumn('group_id', 'g.id')->whereNull('left_at'), 'size')
            ->get()->keyBy('id');
        $shared = DB::table('pool_members')->whereIn('user_id', $ids)->whereIn('group_id', $groups->keys())
            ->whereNull('left_at')->get(['user_id', 'group_id'])->groupBy('user_id');
        $invited = DB::table('pool_invitations')->whereIn('group_id', $groups->keys())->whereIn('recipient_id', $ids)
            ->where('status', 'pending')->where('expires_at', '>', now())->get(['recipient_id', 'group_id'])->groupBy('recipient_id');
        foreach ($people as $person) {
            $person->status = match (true) {
                $connected->contains($person->id) => 'Friends',
                $incoming->contains($person->id) => 'Received',
                $outgoing->contains($person->id) => 'Sent',
                default => 'Not connected',
            };
            $person->mutual = $mutual->get($person->id, collect())->pluck('name');
            $person->shared = $groups->only($shared->get($person->id, collect())->pluck('group_id')->all());
            $person->eligible = $groups->except($person->shared->keys()->merge($invited->get($person->id, collect())->pluck('group_id'))->all())
                ->filter(fn ($group) => ($group->owner === $uid || $group->treasurer) && (! $group->member_limit || $group->size < $group->member_limit));
        }
        $friendEvents = DB::table('pool_friend_events as e')->join('users as actor', 'actor.id', 'e.actor_id')
            ->join('users as other', 'other.id', 'e.other_id')->where('e.actor_id', $uid)->orWhere('e.other_id', $uid)
            ->latest('e.id')->limit(6)->get(['actor.name as actor', 'other.name as other', 'e.action', 'e.created_at']);

        return $base + compact('people', 'friendEvents');
    }
}
