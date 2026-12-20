<?php

namespace App\Poolside\Auth;

class Register extends \Filament\Auth\Pages\Register
{
    protected static string $layout = 'poolside.auth.layout';

    public function hasLogo(): bool
    {
        return false;
    }

    public function getSubheading(): \Illuminate\Support\HtmlString
    {
        return new \Illuminate\Support\HtmlString('Already a member? '.$this->loginAction->toHtml());
    }

    public function getHeading(): string
    {
        return 'Create your account';
    }
}
