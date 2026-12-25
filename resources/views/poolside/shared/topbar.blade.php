<header id="topbar">
    <div class="flex">
        <button id="toggle-nav" type="button" aria-controls="sidebar" aria-expanded="true" aria-label="Toggle navigation" onclick="toggleNavigation()">
            <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
        </button>
        <details class="popover switcher" name="top-menu">
            <summary aria-label="Switch group"><span>{{ $group['name'] ?? 'Choose group' }}</span> &#9662;</summary>
            <div>
                @foreach ($groups as $option)
                    <button onclick="save('switch',{id:{{ $option['id'] }}})" @if($option['id'] === $group['id']) aria-current="true" @endif>
                        @if ($option['picture'])
                            <img class="avatar" src="{{ $option['picture'] }}" alt="">
                        @else
                            <span class="avatar">{{ mb_strtoupper(mb_substr($option['name'],0,1)) }}</span>
                        @endif
                        <span>{{ $option['name'] }}<small>{{ $option['role'] }}</small></span>
                        @if ($option['id'] === $group['id']) &#10003; @endif
                    </button>
                @endforeach
                <a href="/poolside/groups?panel=create">Create group</a>
                <a href="/poolside/groups?panel=join">Join group</a>
            </div>
        </details>
    </div>
    <div class="flex">
        @php($approvals = $loans->where('status','Pending')->where('l',$uid)->count())
        <details class="popover" name="top-menu">
            <summary aria-label="Notifications">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 10a7 7 0 0 1 14 0v4l2 3H3l2-3zM9 20q3 4 6 0"/></svg>
                @if ($requests+$invites+$approvals)<b>{{ $requests+$invites+$approvals }}</b>@endif
            </summary>
            <div>
                <b>Notifications</b>
                <a href="/poolside/groups?panel=invitations">Group invitations ({{ $invites }})</a>
                <a href="/poolside/friends?friendTab=incoming">Friend requests ({{ $requests }})</a>
                <a href="/poolside/borrowing">Current group approvals ({{ $approvals }})</a>
            </div>
        </details>
        <details class="popover" name="top-menu">
            <summary aria-label="Account menu">
                @if ($photo = auth()->user()->getFilamentAvatarUrl())
                    <img class="avatar" src="{{ $photo }}" alt="">
                @else
                    <span class="avatar">@include('poolside.shared.initials')</span>
                @endif
            </summary>
            <div>
                <b>{{ auth()->user()->name }}</b>
                <small>{{ auth()->user()->email }}</small>
                <small>{{ auth()->user()->is_admin ? 'System Administrator' : ($group['role'] ?? 'Member') }}</small>
                <a href="/poolside/profile">My profile</a>
                <a href="/poolside/profile#settings">Account settings</a>
                <button onclick="toggleAppearance()">Switch light / dark mode</button>
                <button form="logout">Sign out</button>
            </div>
        </details>
    </div>
</header>