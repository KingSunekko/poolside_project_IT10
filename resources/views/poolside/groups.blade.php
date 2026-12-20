<section>
<div class="scroll">
    <table>
        <thead><tr><th>Group</th><th>Creator</th><th>Members</th><th>Cash</th><th>Action</th></tr></thead>
        <tbody>
            @forelse ($groups as $item)
                <tr>
                    <td>{{ $item['name'] }}</td>
                    <td>{{ $users[$item['owner']] }}</td>
                    <td>{{ count($item['members']) }}</td>
                    <td>{{ $money($item['cash']) }}</td>
                    <td>@if ($item['id'] === $group['id']) Selected @else <button onclick="save('switch', {id: {{ $item['id'] }}})">Open</button> @endif</td>
                </tr>
            @empty
                <tr><td colspan="5">No records yet.</td></tr>
            @endforelse
        </tbody>
    </table>
</div>
</section>
<section>
    <h2>Current members</h2>
    @foreach ($members as $person)
        <p>@include('poolside.shared.person')</p>
    @endforeach
</section>
