# Multi-stage build for the Multi-Role API (ASP.NET Core 8).
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY src/MultiRole.Api/MultiRole.Api.csproj src/MultiRole.Api/
RUN dotnet restore src/MultiRole.Api/MultiRole.Api.csproj
COPY src/ src/
RUN dotnet publish src/MultiRole.Api/MultiRole.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
ENV ASPNETCORE_URLS=http://0.0.0.0:8080
EXPOSE 8080
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "MultiRole.Api.dll"]
