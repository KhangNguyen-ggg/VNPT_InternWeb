<?php

const VNVD_API_BASE = 'https://vnpt-internweb.onrender.com';

function vnvdApiGet(string $path): array
{
    $context = stream_context_create(['http' => ['timeout' => 5, 'ignore_errors' => true]]);
    $json = @file_get_contents(VNVD_API_BASE . $path, false, $context);
    $data = is_string($json) ? json_decode($json, true) : null;
    return is_array($data) ? $data : [];
}
