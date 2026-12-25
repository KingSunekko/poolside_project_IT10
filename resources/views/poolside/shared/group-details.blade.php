<section>
    <div class="flex">
        @if ($detail->picture)<img class="group-photo" src="{{ $detail->picture }}" alt="">@endif
        <h2>{{ $detail->name }}</h2>
        <span class="badge">{{ $detail->role }}</span>
        @if ($detail->archived_at) <span class="badge gold">Archived · Read only</span> @endif
    </div>
    <p>{{ $detail->category }} · {{ $detail->privacy }} · {{ $detail->size }}{{ $detail->member_limit ? ' / '.$detail->member_limit : '' }} members</p>
    <div class="flex">
        @foreach (['overview','members','transactions','activity','settings'] as $tab)
            <button @class(['active'=>$panel===$tab]) wire:click="show('{{ $tab }}', {{ $detail->id }})">{{ ucfirst($tab) }}</button>
        @endforeach
    </div>
</section>
@if ($panel === 'overview')
    <section>
        <small>Group savings</small>
        <p class="amount">{{ $money($detail->cash) }}</p>
        <p>My savings <b>{{ $money($detail->personal) }}</b></p>
        @if ($detail->goal)
            <small>Goal {{ $money($detail->goal) }}</small>
            <progress value="{{ max(0,$detail->cash) }}" max="{{ $detail->goal }}"></progress>
        @endif
        <p>{{ $detail->description }}</p>
        <small>Owned by {{ $people->firstWhere('id',$detail->owner)?->name }}</small>
    </section>
@elseif ($panel === 'members')
    @if ($manager && !$detail->archived_at)
        <section>
            <h2>Invite members</h2>
            <form wire:submit="invite">
                @if ($friends->except($people->pluck('id')->all())->isNotEmpty())
                    <label>Friends<select multiple wire:model="recipients">
                        @foreach ($friends->except($people->pluck('id')->all()) as $friendId=>$name)
                            <option value="{{ $friendId }}">{{ $name }}</option>
                        @endforeach
                    </select></label>
                @endif
                <label>Usernames<input wire:model="usernames" placeholder="Separate usernames with commas"></label>
                <label>Optional message<input wire:model="message" maxlength="500"></label>
                <button class="primary">Send invitations</button>
                <small>Invitations expire after seven days.</small>
            </form>
            @foreach ($outgoing as $sent)
                <div class="row group-line">{{ $sent->name }} · Pending <button wire:click="respond({{ $sent->id }}, 'cancel')">Cancel invitation</button></div>
            @endforeach
        </section>
    @endif
    <section>
        <h2>Members</h2>
        <label>Search members<input type="search" wire:model.live.debounce.300ms="memberSearch" placeholder="Name or username"></label>
        @forelse ($matchingMembers as $member)
            <div class="row group-line">
                <div>{{ $member->name }} <span class="badge">{{ $member->id===$detail->owner ? 'Owner' : ($member->treasurer ? 'Treasurer' : 'Member') }}</span>
                    <small>{{ $member->active ? 'Active' : 'Inactive' }}</small>
                    <small>Contributed {{ $manager || $member->id === $uid ? $money($contributions[$member->id] ?? 0) : 'Private' }}</small>
                    <details>
                        <summary>View profile</summary>
                        @if ($member->avatar)<img class="group-photo" src="{{ Storage::disk('local')->temporaryUrl($member->avatar, now()->addHour()) }}" alt="">@endif
                        <b>{{ $member->name }}</b> {{ $member->username ? '@'.$member->username : '' }}
                    </details>
                    @if ($member->joined_at) <small>Joined {{ \Illuminate\Support\Carbon::parse($member->joined_at)->timezone('Asia/Manila')->format('M j, Y') }}</small> @endif
                </div>
                @if (!$detail->archived_at && $uid===$detail->owner && $member->id!==$uid)
                    <div class="flex">
                        @if ($member->active || $member->treasurer)
                        <button wire:click="membership('{{ $member->treasurer ? 'demote' : 'promote' }}', {{ $member->id }})">{{ $member->treasurer ? 'Make Member' : 'Make Treasurer' }}</button>
                        @endif
                        @if ($member->active)
                        <button wire:confirm="Transfer ownership and become a member?" wire:click="membership('transfer', {{ $member->id }})">Transfer ownership</button>
                        @endif
                        <button wire:confirm="Remove this member?" wire:click="membership('remove', {{ $member->id }})">Remove</button>
                    </div>
                @endif
            </div>
        @empty <p>No matching members.</p> @endforelse
    </section>
@elseif ($panel === 'settings')
    @if ($manager && $detail->owner !== $uid && !$detail->archived_at && $detail->code)
        <section><h2>Invitation code</h2><p><b>{{ $detail->code }}</b> <button onclick="copyGroupCode(this)">Copy code</button></p></section>
    @endif
    @if ($detail->owner === $uid && !$detail->archived_at)
        @include('poolside.shared.group-editor')
        @if ($detail->privacy === 'Private')
            <section>
                <h2>Invitation code</h2>
                @if ($detail->code)
                    <p><b>{{ $detail->code }}</b> <button onclick="copyGroupCode(this)">Copy code</button></p>
                    <label>Expiration date (end of day, Manila time)<input type="date" wire:model="expiry" min="{{ $today->toDateString() }}"></label>
                    <div class="flex">
                        <button wire:click="configure('expiry')">Save expiration</button>
                        <button wire:confirm="Replace the current code and clear its expiration?" wire:click="configure('generate')">Regenerate</button>
                        <button wire:click="configure('disable')">Disable code</button>
                    </div>
                @else <button wire:click="configure('generate')">Generate code</button> @endif
            </section>
        @endif
    @endif
    <section>
        @if ($detail->owner === $uid)
            @if ($detail->archived_at)
                <button wire:click="membership('restore')">Restore group</button>
            @else
                <p>Transfer ownership before leaving. Archiving cancels pending invitations and keeps all records.</p>
                <button wire:confirm="Archive this group and cancel pending invitations?" wire:click="membership('archive')">Archive group</button>
            @endif
        @elseif (!$detail->archived_at)
            <button wire:confirm="Leave this group?" wire:click="membership('leave')">Leave group</button>
        @else
            Only the owner can restore this group.
        @endif
    </section>
@endif
@foreach ($groupRecords ?? [] as $recordTab => $records)
    <section>
        <h2>{{ $recordTab === 'activity' ? ($panel === 'overview' ? 'Recent activity' : 'Group activity') : ($manager ? 'Group transactions' : 'My transactions') }}</h2>
        @forelse ($records as $record)
            <div class="row group-line">
                <div><b>{{ $record->name }}</b> · {{ $record->note }}<small>{{ \Illuminate\Support\Carbon::parse($record->created_at)->timezone('Asia/Manila')->format('M j, Y g:i A') }} PHT</small></div>
                @if ($recordTab==='transactions') <span>{{ $record->type }} · {{ $money($record->amount) }}</span> @endif
            </div>
        @empty <p>No records yet.</p> @endforelse
    </section>
@endforeach
