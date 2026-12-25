<?php

namespace App\Poolside\Pages;

use App\Models\User;
use App\Poolside\Auth\Register;
use App\Poolside\PoolPage;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Livewire\Attributes\Locked;
use Livewire\WithPagination;

class Users extends PoolPage
{
    use WithPagination;

    protected static ?int $navigationSort = 7;

    public string $search = '';

    public string $status = '';

    public string $role = '';

    public string $sort = 'name';

    public string $memberName = '';

    public ?string $memberPhone = null;

    #[Locked]
    public ?int $selectedAccount = null;

    public static function canAccess(): bool
    {
        return auth()->user()?->active && auth()->user()->is_admin;
    }

    public function updated(string $property): void
    {
        if (in_array($property, ['search', 'status', 'role', 'sort'], true)) {
            $this->resetPage();
        }
    }

    public function inspect(int $id): void
    {
        abort_unless(static::canAccess(), 403);
        $member = User::findOrFail($id);
        $this->selectedAccount = $id;
        $this->memberName = $member->name;
        $this->memberPhone = $member->phone;
    }

    public function saveMember(): void
    {
        abort_unless(static::canAccess(), 403);
        $this->memberName = trim($this->memberName);
        $this->validate([
            'memberName' => ['required', 'string', 'max:255'],
            'memberPhone' => ['nullable', 'regex:/^\+?[0-9][0-9 ()-]{5,21}[0-9]$/'],
        ]);
        DB::transaction(function (): void {
            $user = User::lockForUpdate()->findOrFail($this->selectedAccount);
            $user->update(['name' => $this->memberName, 'phone' => $this->memberPhone ?: null]);
            $this->audit('Edited profile', $user->id);
        });
        session()->flash('directoryStatus', 'Profile saved.');
    }

    public function setActive(int $id, bool $active): void
    {
        abort_unless(static::canAccess(), 403);
        DB::transaction(function () use ($id, $active): void {
            $member = User::lockForUpdate()->findOrFail($id);
            if (! $active && ($id === auth()->id() || DB::table('pool_groups')->where('owner', $id)->exists())) {
                throw ValidationException::withMessages(['account' => 'You cannot deactivate yourself or a group owner. Transfer ownership first.']);
            }
            if ($member->active !== $active) {
                $member->active = $active;
                $member->save();
                $this->audit($active ? 'Reactivated' : 'Deactivated', $id);
            }
        });
    }

    public function setRegistration(bool $open): void
    {
        abort_unless(static::canAccess(), 403);
        DB::transaction(function () use ($open): void {
            DB::table('pool_settings')->where('id', 1)->update(['registration_open' => $open]);
            $this->audit($open ? 'Opened registration' : 'Closed registration');
        });
    }

    private function audit(string $action, ?int $id = null): void
    {
        DB::table('pool_admin_events')->insert([
            'actor_id' => auth()->id(), 'user_id' => $id, 'action' => $action, 'created_at' => now(),
        ]);
    }

    protected function getViewData(): array
    {
        abort_unless(static::canAccess(), 403);
        $pattern = '%'.trim($this->search).'%';
        $accounts = User::query()->where(fn ($query) => $query->whereLike('name', $pattern)
            ->orWhereLike('email', $pattern)->orWhereLike('username', $pattern))
            ->when($this->status !== '', fn ($query) => $query->where('active', $this->status === 'active'))
            ->when($this->role !== '', fn ($query) => $query->where('is_admin', $this->role === 'admin'))
            ->orderBy($this->sort === 'name' ? 'name' : 'created_at', $this->sort === 'newest' ? 'desc' : 'asc')
            ->orderBy('id')->paginate(10);
        $events = DB::table('pool_admin_events as e')->join('users as actor', 'actor.id', '=', 'e.actor_id')
            ->leftJoin('users as subject', 'subject.id', '=', 'e.user_id')
            ->latest('e.id')->limit(15)->get(['actor.name as actor', 'subject.name as subject', 'e.action', 'e.created_at']);

        return parent::getViewData() + [
            'accounts' => $accounts, 'account' => User::find($this->selectedAccount),
            'adminEvents' => $events, 'registrationOpen' => Register::isOpen(),
        ];
    }
}
