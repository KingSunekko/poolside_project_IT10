@include('poolside.shared.cards')
<div class="split">
    @include('poolside.shared.chart')
    <section>
        <div class="row"><h2>Approval inbox</h2><button class="link" onclick="location.assign('/poolside/borrowing')">View all →</button></div>
        @forelse ($loans->where('status', 'Pending')->where('l', $uid)->take(1) as $loan)
            @include('poolside.shared.loan')
        @empty
            <p>No requests waiting for you.</p>
        @endforelse
    </section>
</div>
@include('poolside.shared.transactions', ['rows' => $entries->reverse()->take(5)])
