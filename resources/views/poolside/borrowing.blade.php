<section>
    <h2>Loans &amp; requests</h2>
    <p>Only the selected lender can approve. Each overdue calendar day adds ₱500 until fully paid. Repayments return to the lender’s savings.</p>
    @forelse ($loans as $loan)
        @include('poolside.shared.loan')
    @empty
        No loans yet.
    @endforelse
</section>
