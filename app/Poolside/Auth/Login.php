<?php

namespace App\Poolside\Auth;

class Login extends \Filament\Auth\Pages\Login
{
    protected static string $layout = 'poolside.auth.layout';

    public function hasLogo(): bool
    {
        return false;
    }

    public function getSubheading(): string | \Illuminate\Contracts\Support\Htmlable | null
    {
        if (filled($this->userUndertakingMultiFactorAuthentication)) {
            return parent::getSubheading();
        }

        return new \Illuminate\Support\HtmlString('New to Poolside? '.$this->registerAction->toHtml());
    }

    public function getHeading(): string
    {
        return 'Welcome back';
    }
}

