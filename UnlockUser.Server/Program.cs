global using JobRelatedHelpLibrary.Interfaces;
global using UnlockUser.Server.DataModels;
global using UnlockUser.Server.Extensions;
global using UnlockUser.Server.FormModels;
global using UnlockUser.Server.Interface;
global using UnlockUser.Server.IServices;
global using UnlockUser.Server.Models;
global using UnlockUser.Server.Services;
global using UnlockUser.Server.ViewModels;
global using GoogleUserModel = Google.Apis.Admin.Directory.directory_v1.Data.User;
global using UserModel = UnlockUser.Server.Models.User;

using JobRelatedHelpLibrary.Extenssions;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using Serilog;
using Serilog.Events;
using System.Security.Claims;
using System.Text;
using System.Security.Cryptography;


var builder = WebApplication.CreateBuilder(args);

#region Configuration
if (!builder.Environment.IsDevelopment())
{
    // Remove default JSON configuration providers
    var jsonSources = builder.Configuration.Sources
        .Where(source =>
            source is Microsoft.Extensions.Configuration.Json.JsonConfigurationSource)
        .ToList();

    foreach (var source in jsonSources)
    {
        builder.Configuration.Sources.Remove(source);
    }

    // Encrypted configuration file
    string encryptedPath = Path.Combine(
        builder.Environment.ContentRootPath,
        "appsettings.enc"
    );

    byte[] encrypted = File.ReadAllBytes(encryptedPath);

    byte[] decrypted = ProtectedData.Unprotect(
        encrypted,
        null,
        DataProtectionScope.LocalMachine
    );

    try
    {
        using var stream = new MemoryStream(decrypted);

        builder.Configuration.AddJsonStream(stream);
    }
    finally
    {
        CryptographicOperations.ZeroMemory(decrypted);
        CryptographicOperations.ZeroMemory(encrypted);
    }
}
#endregion

#region Implemented
ConfigurationManager configuration = builder.Configuration;

// Ensure log directory exists
Directory.CreateDirectory("wwwroot/logs");

// Replace default logging with Serilog
builder.Host.UseSerilog((context, services, configuration) =>
{
    configuration
        // Default level for your app
        .MinimumLevel.Information()
        // Suppress framework noise
        .MinimumLevel.Override("Microsoft", LogEventLevel.Error)
        .MinimumLevel.Override("System", LogEventLevel.Error)
        .WriteTo.Console()
        // Normal logs (no errors & no information)
        .WriteTo.Logger(lc => lc
            .Filter.ByExcluding(e => e.Level >= LogEventLevel.Error && e.Level >= LogEventLevel.Information && e.Level >= LogEventLevel.Warning)
            .WriteTo.File(
                "wwwroot/logs/app-unlock-.txt",
                rollingInterval: RollingInterval.Day,
                shared: true,
                retainedFileCountLimit: 30,
                fileSizeLimitBytes: 10_000_000, // optional
                rollOnFileSizeLimit: true
            )
        )
        // Authetication logs
        .WriteTo.Logger(lc => lc
            .Filter.ByIncludingOnly(e => e.Level == LogEventLevel.Information) // I need only LogInformation here
            .WriteTo.File(
                "wwwroot/logs/auth-unlock-.txt",
                rollingInterval: RollingInterval.Day,
                shared: true,
                retainedFileCountLimit: 30,
                fileSizeLimitBytes: 10_000_000, // optional
                rollOnFileSizeLimit: true
            )
        )
        // Warning logs
        .WriteTo.Logger(lc => lc
            .Filter.ByIncludingOnly(e => e.Level == LogEventLevel.Warning)
            .WriteTo.File(
                "wwwroot/logs/warning-unlock-.txt",
                rollingInterval: RollingInterval.Day,
                shared: true,
                retainedFileCountLimit: 30,
                fileSizeLimitBytes: 10_000_000, // optional
                rollOnFileSizeLimit: true
            )
        )
        // Error-only logs (separate file)
        .WriteTo.Logger(lc => lc
            .Filter.ByIncludingOnly(e => e.Level == LogEventLevel.Error)
            .WriteTo.File(
                "wwwroot/logs/errors-unlock-.txt",
                rollingInterval: RollingInterval.Day,
                retainedFileCountLimit: 30,
                fileSizeLimitBytes: 10_000_000, // optional
                rollOnFileSizeLimit: true
             )
       );
});

// Services
builder.Services.AddSingleton<IADService, ADService>();
builder.Services.AddSingleton<IHelp, HelpService>();
builder.Services.AddSingleton<ILocalFileService, LocalFileService>();
builder.Services.AddSingleton<ILocalUserService, LocalUserService>();
builder.Services.AddSingleton<ILocalMailService, LocalMailService>();
builder.Services.AddSingleton<IGoogleService, GoogleService>();
builder.Services.AddSingleton<IEduCloudService, EduCloudService>();
builder.Services.AddScoped<DashboardService>();
builder.Services.AddScoped<TopdeskService>();

// Singleton (must not use Scoped services directly)
builder.Services.AddSingleton<IRefreshLockService, RefreshLockService>();

// Authorization policies ---
builder.Services.AddAuthorizationBuilder()
    .AddPolicy("NotImpersonating", policy =>
        policy.RequireAssertion(context =>
            !context.User.IsInRole("Impersonating")))
    .AddPolicy("NotOnlyImpersonating", policy =>
        policy.RequireAssertion(context =>
        {
            var roles = context.User
                .FindAll(ClaimTypes.Role)
                .Select(r => r.Value)
                .ToList();

            return !(roles.Count == 1 && roles.Contains("Impersonating"));
        })
    )
    .AddPolicy("NotUnauthorized", policy =>
        policy.RequireAssertion(context =>
            !context.User.IsInRole("Unauthorized")))
    .AddPolicy("NotManager", policy =>
        policy.RequireAssertion(context =>
            !context.User.IsInRole("IsManager")));

#region Help package library
// Help library pacjage services
builder.Services.AddHelpLocalServices();

// Remove JobRelatedHelpLibrary service IRequestApiService and IMailService if they are registered by default
var requestApiDescriptor = builder.Services.FirstOrDefault(d => d.ServiceType == typeof(IRequestApiService));
if (requestApiDescriptor != null)
{
    builder.Services.Remove(requestApiDescriptor);
}
var mailDescriptor = builder.Services.FirstOrDefault(
    d => d.ServiceType == typeof(IMailService));
if (mailDescriptor != null)
{
    builder.Services.Remove(mailDescriptor);
}



// Replace default registration with one that passes required value if IRequestApiServices is needed
//builder.Services.AddScoped<IRequestApiService>(sp =>
//    new RequestApiService("https://example.com")); 
#endregion

// Authennticatio with Jwt ---
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
}).AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = false;
    options.SaveToken = false;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(configuration["JwtSettings:Key"]!)),
        ValidateIssuer = false,
        ValidateAudience = false,
        ClockSkew = TimeSpan.Zero
    };
});

// Add http accessor ---
builder.Services.AddHttpContextAccessor();

// Add session ---
builder.Services.AddMemoryCache(options => options.TrackStatistics = true); // 2026-11-24 - enables MemoryCache.GetCurrentStatistics() (entry count, hits, misses)
builder.Services.AddDistributedMemoryCache();
builder.Services.AddSession(options =>
{
    //options.IdleTimeout = TimeSpan.FromSeconds(1800); ---
    options.Cookie.HttpOnly = true;
    options.Cookie.IsEssential = true;
});

// Add services to the container.
builder.Services.AddControllers();   //.AddControllersAsServices();

// Services
builder.Services.AddHostedService<TaskScheduleService>();
#endregion

var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();

// Configure the HTTP request pipeline.

app.UseHttpsRedirection();

app.UseAuthorization();
app.UseSession(); // ---


app.MapControllers();

app.MapFallbackToFile("/index.html");

app.Run();