<?php

test('the application opens Poolside', function () {
    $this->get('/')->assertRedirect('/poolside/dashboard');
});
