<div class="group-space">
    <small wire:loading role="status">Updating groups...</small>
    <div class="row group-bar">
        <div class="flex">
            @foreach (['groups' => 'My groups', 'invitations' => 'Invitations ('.$incoming->count().')', 'archived' => 'Archived'] as $key => $label)
                <button wire:click="show('{{ $key }}')" @class(['active' => $panel === $key])>{{ $label }}</button>
            @endforeach
        </div>
        <div class="flex">
            <button wire:click="show('join')">Join by code</button>
            <button class="primary" wire:click="show('create')">+ Create group</button>
        </div>
    </div>
    @if ($errors->any()) <section role="alert">{{ $errors->first() }}</section> @endif
    @if ($notice && !$errors->any()) <p role="status">{{ $notice }}</p> @endif
    @if ($panel === 'invitations')
        <section>
            <h2>Incoming invitations</h2>
            @forelse ($incoming as $invite)
                <div class="row group-line">
                    @if ($invite->picture)<img class="group-photo" src="{{ $invite->picture }}" alt="">@endif
                    <div><b>{{ $invite->name }}</b><small>{{ $invite->size }} members &middot; Sent {{ \Illuminate\Support\Carbon::parse($invite->created_at)->timezone('Asia/Manila')->format('M j, Y') }} PHT</small><small>From {{ $invite->sender }} · Expires {{ \Illuminate\Support\Carbon::parse($invite->expires_at)->timezone('Asia/Manila')->format('M j, Y g:i A') }} PHT</small>{{ $invite->message }}</div>
                    <div class="flex">
                        <button wire:click="respond({{ $invite->id }}, 'decline')">Decline</button>
                        <button class="primary" wire:click="respond({{ $invite->id }}, 'accept')">Accept</button>
                    </div>
                </div>
            @empty <p>No pending invitations.</p> @endforelse
        </section>
    @elseif ($panel === 'join')
        <section>
            <h2>Join by code</h2>
            <form wire:submit="checkCode">
                <label>Invitation code<input required wire:model="code" maxlength="12"></label>
                <button>Preview group</button>
            </form>
            @if ($preview)
                <hr><h2>{{ $preview['name'] }}</h2><small>{{ $preview['category'] }}</small><p>{{ $preview['description'] }}</p>
                <button class="primary" wire:click="checkCode(true)">Join group</button>
            @endif
        </section>
    @elseif ($panel === 'create')
        @include('poolside.shared.group-editor')
    @elseif ($detail)
        @include('poolside.shared.group-details')
    @else
        @if ($panel === 'groups')
            <div class="group-summary">
                @foreach (['Joined groups'=>$activeGroups->count(), 'Owned groups'=>$activeGroups->where('owner',$uid)->count(), 'Pending invitations'=>$incoming->count(), 'My total savings'=>$money($activeGroups->sum('personal'))] as $label=>$value)
                    <section><small>{{ $label }}</small><strong>{{ $value }}</strong></section>
                @endforeach
            </div>
        @endif
        <section>
            <div class="row">
                <h2>{{ $directory->count() }} {{ $panel === 'archived' ? 'archived' : 'active' }} groups</h2>
                <button wire:click="$toggle('grid')">{{ $grid ? 'List view' : 'Grid view' }}</button>
            </div>
            <div class="flex group-filters">
                <input type="search" aria-label="Search groups" placeholder="Search groups" wire:model.live.debounce.300ms="search">
                @foreach (['role'=>['Owner','Treasurer','Member'],'category'=>$categories,'sort'=>['Newest','Oldest','Name','Savings','Members']] as $field=>$choices)
                    <select wire:model.live="{{ $field }}" aria-label="{{ ucfirst($field) }}">
                        @if ($field !== 'sort') <option value="">Any {{ $field }}</option> @endif
                        @foreach ($choices as $choice) <option>{{ $choice }}</option> @endforeach
                    </select>
                @endforeach
            </div>
        </section>
        @php
            $pages = max(1, (int) ceil($directory->count() / 6));
            $currentPage = min($pages, max(1, $number));
        @endphp
        <div @class(['group-grid'=>$grid])>
            @forelse ($directory->forPage($currentPage, 6) as $item)
                <section wire:key="group-{{ $item->id }}" @class(['row'=>!$grid])>
                    <div class="flex">
                        @if ($item->picture)<img class="group-photo" src="{{ $item->picture }}" alt="">@else<span class="avatar">{{ mb_strtoupper(mb_substr($item->name,0,1)) }}</span>@endif
                        <div><h2>{{ $item->name }}</h2><small>{{ $item->category }} · {{ $item->size }} members</small></div>
                        <span class="badge">{{ $item->role }}</span>
                    </div>
                    <p>{{ $item->description }}</p>
                    <div><small>Group savings</small><p class="amount">{{ $money($item->cash) }}</p><small>My savings {{ $money($item->personal) }}</small></div>
                    @if ($item->goal) <small>Goal {{ $money($item->goal) }}</small> <progress value="{{ max(0,$item->cash) }}" max="{{ $item->goal }}"></progress> @endif
                    <div class="flex">
                        <button wire:click="show('overview', {{ $item->id }})">View details</button>
                        @if (!$item->archived_at)
                            @if ($groupId === $item->id) <span class="badge">Selected</span>
                            @else <button class="primary" onclick="save('switch', {id: {{ $item->id }}})">Switch</button> @endif
                        @endif
                    </div>
                </section>
            @empty <section>No groups found. Try another filter or join a group.</section> @endforelse
        </div>
        @if ($pages > 1)
            <div class="flex">
                <button @disabled($currentPage===1) wire:click="$set('number', {{ $currentPage-1 }})">Previous</button>
                {{ $currentPage }} / {{ $pages }}
                <button @disabled($currentPage===$pages) wire:click="$set('number', {{ $currentPage+1 }})">Next</button>
            </div>
        @endif
    @endif
</div>
