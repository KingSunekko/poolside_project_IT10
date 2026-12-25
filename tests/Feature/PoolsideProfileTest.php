<?php

use App\Models\User;
use App\Poolside\Auth\EditProfile;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Livewire\Livewire;

uses(RefreshDatabase::class);

test('profile navigation and settings are available to signed-in members', function () {
    $this->get('/poolside/profile')->assertRedirect();
    $this->actingAs(User::factory()->create());
    $this->get('/poolside/dashboard')->assertOk()->assertSee('profile-link');
    $this->get('/poolside/profile')->assertOk()->assertSee('fi-theme-switcher')->assertSeeText('Personal details')->assertSeeText('Password and security');
});

test('members can edit a name but email changes require their current password', function () {
    Filament::setCurrentPanel('poolside');
    $member = User::factory()->create();
    $this->actingAs($member);
    Livewire::test(EditProfile::class)->fillForm(['name' => 'Example Member'])->call('save')->assertHasNoErrors();
    expect($member->refresh()->name)->toBe('Example Member');
    $email = $member->email;
    Livewire::test(EditProfile::class)->fillForm(['email' => fake()->safeEmail(), 'currentPassword' => 'invalid'])
        ->call('save')->assertHasFormErrors(['currentPassword']);
    expect($member->refresh()->email)->toBe($email);
});

test('changing the profile password requires confirmation and the current password', function () {
    Filament::setCurrentPanel('poolside');
    $member = User::factory()->create();
    $this->actingAs($member);
    $password = Str::password(20);
    Livewire::test(EditProfile::class)
        ->fillForm(['password' => $password])
        ->call('save')->assertHasFormErrors(['passwordConfirmation', 'currentPassword'])
        ->fillForm(['passwordConfirmation' => $password, 'currentPassword' => 'password'])
        ->call('save')->assertHasNoErrors();
    expect(Hash::check($password, $member->refresh()->password))->toBeTrue();
});

test('members can set contact details but cannot attach arbitrary files', function () {
    Filament::setCurrentPanel('poolside');
    $this->actingAs($user = User::factory()->create());
    Livewire::test(EditProfile::class)->assertSee('Total savings')->fillForm(['username' => 'pool_member', 'phone' => '+639171234567'])->call('save')->assertHasNoErrors();
    expect($user->refresh()->phone)->toBe('+639171234567')->and($user->username)->toBe('pool_member');
    Livewire::test(EditProfile::class)->fillForm(['phone' => 'invalid', 'avatar' => UploadedFile::fake()->create('note.txt', 1, 'text/plain')])
        ->call('save')->assertHasFormErrors(['phone', 'avatar']);
});
