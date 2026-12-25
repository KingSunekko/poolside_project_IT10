<section>
    <div class="row">
        <h2>Account directory</h2>
        <button wire:click="setRegistration({{ $registrationOpen ? 'false' : 'true' }})" wire:confirm="Change public registration?">{{ $registrationOpen ? 'Close registration' : 'Open registration' }}</button>
    </div>
    <div class="flex" style="flex-wrap:wrap">
        <input aria-label="Search accounts" type="search" placeholder="Name, username or email" wire:model.live.debounce.350ms="search">
        <select aria-label="Sort accounts" wire:model.live="sort">
            <option value="name">Name A-Z</option><option value="newest">Newest first</option><option value="oldest">Oldest first</option>
        </select>
        <select aria-label="Account status" wire:model.live="status">
            <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
        </select>
        <select aria-label="Account role" wire:model.live="role">
            <option value="">All roles</option><option value="admin">Administrator</option><option value="member">Member</option>
        </select>
    </div>
    @error('account') <p role="alert">{{ $message }}</p> @enderror
    <div class="scroll">
        <table>
            <thead><tr><th>Account</th><th>Registered</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
                @forelse ($accounts as $person)
                    <tr wire:key="account-{{ $person->id }}">
                        <td><div class="flex">
                            @if ($photo = $person->getFilamentAvatarUrl())
                                <img class="avatar" src="{{ $photo }}" alt="">
                            @else
                                <span class="avatar">{{ mb_strtoupper(mb_substr($person->name,0,1)) }}</span>
                            @endif
                            <div>{{ $person->name }} &middot; #{{ $person->id }}
                                <small>{{ $person->username ? '@'.$person->username : 'No username' }}</small>
                                <small>{{ $person->email }}</small>
                            </div>
                        </div></td>
                        <td>{{ $person->created_at?->timezone('Asia/Manila')->format('M j, Y') ?? 'Unknown' }}</td>
                        <td>{{ $person->is_admin ? 'Administrator' : 'Member' }}</td>
                        <td>{{ $person->active ? 'Active' : 'Inactive' }}</td>
                        <td>
                            <button wire:click="inspect({{ $person->id }})">Details</button>
                            @if ($person->id !== $uid)
                                <button wire:click="setActive({{ $person->id }}, {{ $person->active ? 'false' : 'true' }})" wire:confirm="Change access for {{ $person->name }}?">{{ $person->active ? 'Deactivate' : 'Reactivate' }}</button>
                            @endif
                        </td>
                    </tr>
                @empty
                    <tr><td colspan="5">No matching accounts.</td></tr>
                @endforelse
            </tbody>
        </table>
    </div>
    @if ($accounts->hasPages())
        <div class="row">
            <button wire:click="previousPage" @disabled($accounts->onFirstPage())>Previous</button>
            Page {{ $accounts->currentPage() }} of {{ $accounts->lastPage() }}
            <button wire:click="nextPage" @disabled(! $accounts->hasMorePages())>Next</button>
        </div>
    @endif
</section>
@if ($account)
    <section wire:key="editing-{{ $account->id }}">
        <h2>Account #{{ $account->id }}</h2>
        <p>{{ $account->username ?? 'No username' }} &middot; {{ $account->email }}</p>
        <form wire:submit="saveMember">
            <label>Name <input required maxlength="255" wire:model="memberName"></label>
            @error('memberName') <p role="alert">{{ $message }}</p> @enderror
            <label>Phone <input type="tel" maxlength="24" wire:model="memberPhone"></label>
            @error('memberPhone') <p role="alert">{{ $message }}</p> @enderror
            <button type="submit">Save changes</button>
            <span role="status">{{ session('directoryStatus') }}</span>
        </form>
    </section>
@endif
<section>
    <h2>Recent administrator activity</h2>
    @forelse ($adminEvents as $event)
        <p>{{ $event->actor }} &middot; {{ $event->action }} {{ $event->subject }}
            <small>{{ Illuminate\Support\Carbon::parse($event->created_at)->timezone('Asia/Manila')->format('M j, Y g:i A') }} PHT</small>
        </p>
    @empty
        <p>No administrator changes yet.</p>
    @endforelse
</section>
