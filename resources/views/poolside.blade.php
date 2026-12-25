<div id="poolside">
    @include('poolside.shared.sidebar')
    <main>
        @include('poolside.shared.topbar')
        <div id="content">
            <div class="row intro">
                <div>
                    <h1>{{ ucfirst(str_replace('-', ' ', $page)) }}</h1>
                    <small>{{ $group['name'] ?? 'No group selected' }} · {{ $members->count() }} members</small>
                </div>
                @if ($group)
                    <div class="flex">@include('poolside.shared.actions')</div>
                @endif
            </div>
            @if (!$group && !in_array($page,['friends','groups','users']))
                <section>
                    <h2>Start a savings group</h2>
                    <p>Create your first group or join one with an invitation.</p>
                    <div class="flex">
                        <a class="cta" href="/poolside/groups?panel=create">Create group</a>
                        <a class="link" href="/poolside/groups?panel=join">Join group</a>
                    </div>
                </section>
            @else
                @include('poolside.'.$page)
            @endif
        </div>
    </main>
    @include('poolside.shared.forms')
    <div wire:ignore id="toast" role="status"></div>
    <form id="logout" method="post" action="{{ route('filament.poolside.auth.logout') }}">@csrf</form>
</div>
