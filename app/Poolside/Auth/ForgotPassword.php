<?php

namespace App\Poolside\Auth;

class ForgotPassword extends \Filament\Auth\Pages\PasswordReset\RequestPasswordReset
{
    protected static string $layout = 'poolside.auth.layout';

    public function hasLogo(): bool
    {
        return false;
    }

    public function getHeading(): string
    {
        return 'Forgot your password?';
    }
}
