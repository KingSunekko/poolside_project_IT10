@if ($history->hasPages())
    <div class="row" aria-label="Pagination">
        <span>Page {{ $history->currentPage() }} of {{ $history->lastPage() }}</span>
        <div class="flex">
            @if ($history->previousPageUrl())<a class="link" href="{{ $history->previousPageUrl() }}">Previous</a>@endif
            @if ($history->nextPageUrl())<a class="cta" href="{{ $history->nextPageUrl() }}">Next</a>@endif
        </div>
    </div>
@endif
