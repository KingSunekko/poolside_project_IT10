<section>
<div class="scroll">
    <table>
        <thead><tr><th>ID</th><th>Name</th><th>Groups in common</th><th>Current group</th></tr></thead>
        <tbody>
            @forelse ($people as $person)
                <tr>
                    <td>{{ $person }}</td>
                    <td>@include('poolside.shared.person')</td>
                    <td>{{ collect($groups)->filter(fn ($item) => $item['members']->contains($person))->count() }}</td>
                    <td>{{ $members->contains($person) ? 'Member' : 'Outside' }}</td>
                </tr>
            @empty
                <tr><td colspan="4">No records yet.</td></tr>
            @endforelse
        </tbody>
    </table>
</div>
</section>
