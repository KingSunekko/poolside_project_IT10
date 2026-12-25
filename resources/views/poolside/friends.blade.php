<div class="friend-directory">
    <div class="friend-tools">
        @foreach (['all' => 'All Friends', 'find' => 'Find Friends', 'incoming' => 'Received Requests', 'sent' => 'Sent Requests'] as $tab => $label)
            <button type="button" wire:click="$set('friendTab', '{{ $tab }}')" aria-pressed="{{ $friendTab === $tab ? 'true' : 'false' }}" @class(['primary' => $friendTab === $tab])>
                {{ $label }} @if ($tab === 'incoming' && $requests) ({{ $requests }}) @endif
            </button>
        @endforeach
        <input type="search" aria-label="Search name or username" placeholder="Search name or username" wire:model.live.debounce.300ms="friendSearch">
    </div>
    @if ($errors->any()) <p role="alert">{{ $errors->first() }}</p> @endif
    @if (session('friendInvite')) <p role="status">{{ session('friendInvite') }}</p> @endif
    <div class="friend-cards">
        @forelse ($people as $person)
            <section wire:key="friend-{{ $friendTab }}-{{ $person->id }}-{{ $person->status }}">
                <div class="friend-identity">
                    @if ($person->avatar)
                        <img alt="" src="{{ Storage::disk('local')->temporaryUrl($person->avatar, now()->addHour()) }}">
                    @else
                        <span class="avatar">{{ mb_strtoupper(mb_substr($person->name, 0, 1)) }}</span>
                    @endif
                    <div><h2>{{ $person->name }}</h2><small>{{ '@'.$person->username }}</small></div>
                    <small>{{ $person->status }}</small>
                </div>
                <p>{{ $person->mutual->count() }} mutual friends &middot; {{ $person->shared->count() }} shared groups</p>
                <details>
                    <summary>View profile</summary>
                    <p>Mutual friends &middot; {{ $person->mutual->join(', ') ?: 'None' }}</p>
                    <p>Shared groups &middot; {{ $person->shared->pluck('name')->join(', ') ?: 'None' }}</p>
                </details>
                <div class="friend-tools">
                    @switch ($person->status)
                        @case ('Friends')
                            <details>
                                <summary>Invite to group</summary>
                                @forelse ($person->eligible as $eligible)
                                    <button wire:click="inviteFriend({{ $person->id }}, {{ $eligible->id }})">{{ $eligible->name }}</button>
                                @empty
                                    <p>No eligible groups.</p>
                                @endforelse
                            </details>
                            <button wire:confirm="Remove this friend? Shared groups, balances and loans will stay unchanged." wire:click="changeFriend({{ $person->id }}, 'remove')">Remove friend</button>
                            @break
                        @case ('Received')
                            <button class="primary" wire:click="changeFriend({{ $person->id }}, 'accept')">Accept</button>
                            <button wire:click="changeFriend({{ $person->id }}, 'decline')">Decline</button>
                            @break
                        @case ('Sent')
                            <button wire:click="changeFriend({{ $person->id }}, 'cancel')">Cancel request</button>
                            @break
                        @default
                            <button class="primary" wire:click="changeFriend({{ $person->id }}, 'send')">Add friend</button>
                    @endswitch
                </div>
            </section>
        @empty
            <section>
                @if ($friendSearch !== '') No search results.
                @elseif ($friendTab === 'all') No friends yet. <button wire:click="$set('friendTab', 'find')">Find Friends</button>
                @elseif ($friendTab === 'find') No users found.
                @elseif ($friendTab === 'incoming') No incoming requests.
                @else No sent requests.
                @endif
            </section>
        @endforelse
    </div>
    @if ($people->hasPages())
        <div class="friend-tools">
            <button wire:click="previousPage" @disabled($people->onFirstPage())>Previous</button>
            Page {{ $people->currentPage() }}
            <button wire:click="nextPage" @disabled(! $people->hasMorePages())>Next</button>
        </div>
    @endif
    @if ($friendEvents->isNotEmpty())
        <section>
            <h2>Private activity</h2>
            @foreach ($friendEvents as $event)
                <p>{{ $event->actor }} &middot; {{ \App\Services\Friendships::ACTIONS[$event->action] }} {{ $event->other }}
                    <small>{{ \Illuminate\Support\Carbon::parse($event->created_at)->timezone('Asia/Manila')->format('M j, Y g:i A') }} PHT</small>
                </p>
            @endforeach
        </section>
    @endif
</div>
