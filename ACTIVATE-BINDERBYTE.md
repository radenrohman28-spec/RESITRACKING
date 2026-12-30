# Tracking API removed — v4.4.5

The owner requested removal of Binderbyte and all automatic courier API checks. Do not activate the old integration.

The current web app contains no tracking panel, health request, tracking request, tracking timer or provider key. Its shared network layer accepts only Supabase Auth/REST endpoints for login and parcel-data synchronization. The optional resitracking-track source now returns inactive/410 without external requests or data writes.

This is a repository source change, NOT a Supabase deployment. No function, scheduler or secret was deployed/changed in Supabase from this chat. The previous integration was not activated by this assistant. If anyone separately enabled a function, cron job or provider subscription, its owner must disable it in that service; GitHub Pages cannot revoke server secrets or cancel subscriptions. Old SQL/source and historical tracking events are kept only for compatibility/audit and do not run themselves.

Parcel statuses now follow manual recording and scans. Existing stored historical results are retained as historical data. Cloud data synchronization is not a courier API lookup and remains enabled. KasirKita is unchanged.
