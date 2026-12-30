# Story sources

Source for the scrolly stories. GitHub Pages skips folders that start with
`_`, so nothing here is served. The built copies in `/shakespeare` and `/slang`
are what the site serves.

To release a story:

    cd _src/<story>
    npm ci
    npm run build
    npm run release

then commit the built folder (and the source changes) from the repo root.
