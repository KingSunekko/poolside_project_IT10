<?php

namespace App\Poolside\Auth;

class ResetPassword extends \Filament\Auth\Pages\PasswordReset\ResetPassword
{
    protected static string $layout = 'poolside.auth.layout';

    public function hasLogo(): bool
    {
        return false;
    }

    public function getHeading(): string
    {
        return 'Choose a new password';
    }
}
