<?php

use App\Models\User;
use App\Poolside\Auth\ForgotPassword;
use Filament\Facades\Filament;
use Filament\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Livewire\Livewire;

uses(RefreshDatabase::class);

test('poolside guests see branded account screens', function () {
    foreach (['login', 'register', 'password-reset/request'] as $path) {
        $this->get('/poolside/'.$path)->assertOk()->assertSeeText('Save together.')->assertSee('poolside-auth.css');
    }
    $this->get('/admin/login')->assertDontSee('poolside-auth.css');
});

test('members can request a signed reset link', function () {
    Notification::fake();
    Filament::setCurrentPanel('poolside');
    $user = User::factory()->create();
    Livewire::test(ForgotPassword::class)->fillForm(['email' => $user->email])->call('request')->assertHasNoErrors();
    Notification::assertSentTo($user, ResetPassword::class, function ($notification) {
        $this->get($notification->url)->assertOk()->assertSee('poolside-auth.css');
        return true;
    });
});

test('a new member can register and sign in again', function () {
    Filament::setCurrentPanel('poolside');
    $email = fake()->unique()->safeEmail();
    $password = Illuminate\Support\Str::password(20);
    Livewire::test(App\Poolside\Auth\Register::class)
        ->fillForm(['name' => 'Test member', 'email' => $email, 'password' => $password, 'passwordConfirmation' => $password])
        ->call('register')->assertHasNoErrors();
    $member = User::whereEmail($email)->firstOrFail();
    $this->assertAuthenticatedAs($member);
    auth()->logout();
    Livewire::test(App\Poolside\Auth\Login::class)
        ->fillForm(['email' => $email, 'password' => $password])
        ->call('authenticate')->assertHasNoErrors();
    $this->assertAuthenticatedAs($member);
});

test('a valid reset token changes the password', function () {
    Filament::setCurrentPanel('poolside');
    $member = User::factory()->create();
    $token = Illuminate\Support\Facades\Password::createToken($member);
    $password = Illuminate\Support\Str::password(20);
    Livewire::test(App\Poolside\Auth\ResetPassword::class, ['email' => $member->email, 'token' => $token])
        ->fillForm(['password' => $password, 'passwordConfirmation' => $password])
        ->call('resetPassword')->assertHasNoErrors();
    expect(Illuminate\Support\Facades\Hash::check($password, $member->refresh()->password))->toBeTrue();
});
