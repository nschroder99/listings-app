// The app's only libraries, bundled into ../vendor.js: Preact (runs the React code in index.html) and Supabase sign-in.
import * as React from 'preact/compat';
import { createRoot } from 'preact/compat/client';
import { AuthClient } from '@supabase/auth-js';
window.React = React; window.ReactDOM = { createRoot }; window.AuthClient = AuthClient;
