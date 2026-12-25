<?php

use App\Models\User;
use App\Poolside\Pages\Users;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Livewire\Livewire;

uses(RefreshDatabase::class);

test('members cannot open the directory or keep using it after losing admin access', function () {
    Filament::setCurrentPanel('poolside');
    $user = User::factory()->create();
    $this->actingAs($user)->get('/poolside/users')->assertForbidden();
    $user->forceFill(['is_admin' => true])->save();
    $page = Livewire::test(Users::class);
    $user->forceFill(['is_admin' => false])->save();
    $page->call('setRegistration', false)->assertForbidden();
});

test('administrators can filter and audit changes but cannot deactivate themselves or group owners', function () {
    Filament::setCurrentPanel('poolside');
    $admin = User::factory()->create(['is_admin' => true]);
    $owner = User::factory()->create(['created_at' => now()->subDay()]);
    $member = User::factory()->create();
    DB::table('pool_groups')->insert(['name' => 'Club', 'owner' => $owner->id]);
    $this->actingAs($admin);
    Livewire::test(Users::class)->set('sort', 'newest')->assertSeeInOrder([$member->email, $owner->email])->set('search', $member->email)->assertSee($member->email)->assertDontSee($owner->email)
        ->call('inspect', $member->id)->set('memberName', 'Changed Member')->call('saveMember')->assertHasNoErrors()
        ->call('setActive', $member->id, false)->assertHasNoErrors()
        ->call('setActive', $owner->id, false)->assertHasErrors('account')
        ->call('setActive', $admin->id, false)->assertHasErrors('account');
    expect($member->refresh()->name)->toBe('Changed Member')->and($member->active)->toBeFalse()
        ->and($owner->refresh()->active)->toBeTrue()->and($admin->refresh()->active)->toBeTrue();
    $this->assertDatabaseHas('pool_admin_events', ['actor_id' => $admin->id, 'user_id' => $member->id, 'action' => 'Deactivated']);
    Livewire::test(Users::class)->call('setRegistration', false);
    auth()->logout();
    $this->get('/poolside/register')->assertForbidden();
});
