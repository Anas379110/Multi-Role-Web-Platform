#!/bin/sh
# Start the co-located ephemeral Redis, then the API.
redis-server --save '' --appendonly no --daemonize yes --port 6379
exec dotnet MultiRole.Api.dll
