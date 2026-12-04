using System;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

internal class Program
{
    private static int Main(string[] args)
    {
        if (args.Length < 2)
        {
            ShowUsage();
            return 1;
        }

        string command = args[0].ToLowerInvariant();

        try
        {
            switch (command)
            {
                case "encrypt":
                    RequireArguments(args, 3);
                    Encrypt(args[1], args[2]);
                    break;

                case "decrypt":
                    RequireArguments(args, 3);
                    Decrypt(args[1], args[2]);
                    break;

                case "validate":
                    RequireArguments(args, 2);
                    Validate(args[1]);
                    break;

                case "compare":
                    RequireArguments(args, 3);
                    Compare(args[1], args[2]);
                    break;

                default:
                    ShowUsage();
                    return 1;
            }

            return 0;
        }
        catch (Exception ex)
        {
            Console.ForegroundColor = ConsoleColor.Red;
            Console.WriteLine(
                $"ERROR: {ex.GetType().Name}. Operation failed.");
            Console.ResetColor();

            return 1;
        }
    }

    private static void RequireArguments(string[] args, int count)
    {
        if (args.Length != count)
        {
            throw new ArgumentException("Invalid arguments.");
        }
    }

    private static JsonDocument ParseJson(byte[] bytes)
    {
        var options = new JsonDocumentOptions
        {
            CommentHandling = JsonCommentHandling.Skip,
            AllowTrailingCommas = true
        };

        var document = JsonDocument.Parse(bytes, options);

        if (document.RootElement.ValueKind != JsonValueKind.Object)
        {
            document.Dispose();

            throw new JsonException(
                "Configuration root must be a JSON object.");
        }

        return document;
    }

    private static void Encrypt(string input, string output)
    {
        if (File.Exists(output))
        {
            throw new IOException("Output file already exists.");
        }

        byte[] plain = File.ReadAllBytes(input);

        try
        {
            using (ParseJson(plain))
            {
                Console.WriteLine("JSON: VALID");
            }

            byte[] encrypted = ProtectedData.Protect(
                plain,
                null,
                DataProtectionScope.LocalMachine
            );

            try
            {
                using var file = new FileStream(
                    output,
                    FileMode.CreateNew,
                    FileAccess.Write,
                    FileShare.None
                );

                file.Write(encrypted);
            }
            finally
            {
                CryptographicOperations.ZeroMemory(encrypted);
            }

            Console.WriteLine("Encryption successful.");
        }
        finally
        {
            CryptographicOperations.ZeroMemory(plain);
        }
    }

    private static byte[] DecryptBytes(string input)
    {
        byte[] encrypted = File.ReadAllBytes(input);

        try
        {
            return ProtectedData.Unprotect(
                encrypted,
                null,
                DataProtectionScope.LocalMachine
            );
        }
        finally
        {
            CryptographicOperations.ZeroMemory(encrypted);
        }
    }

    private static void Decrypt(string input, string output)
    {
        if (File.Exists(output))
        {
            throw new IOException("Output file already exists.");
        }

        byte[] plain = DecryptBytes(input);

        try
        {
            using (ParseJson(plain))
            {
                Console.WriteLine("JSON: VALID");
            }

            // Only use this command in a protected directory.
            using var file = new FileStream(
                output,
                FileMode.CreateNew,
                FileAccess.Write,
                FileShare.None
            );

            file.Write(plain);

            Console.WriteLine("Decryption successful.");
        }
        finally
        {
            CryptographicOperations.ZeroMemory(plain);
        }
    }

    private static void Validate(string input)
    {
        byte[] bytes = File.ReadAllBytes(input);

        try
        {
            using (ParseJson(bytes))
            {
                Console.WriteLine("JSON: VALID");
            }
        }
        finally
        {
            CryptographicOperations.ZeroMemory(bytes);
        }
    }

    private static void Compare(string jsonPath, string encryptedPath)
    {
        byte[] original = File.ReadAllBytes(jsonPath);
        byte[] decrypted = DecryptBytes(encryptedPath);

        try
        {
            using var json1 = ParseJson(original);
            using var json2 = ParseJson(decrypted);

            Console.WriteLine("SERVER JSON: VALID");
            Console.WriteLine("ENCRYPTED JSON: VALID");

            bool equal = JsonElement.DeepEquals(
                json1.RootElement,
                json2.RootElement
            );

            if (equal)
            {
                Console.ForegroundColor = ConsoleColor.Green;
                Console.WriteLine("MATCH");
            }
            else
            {
                Console.ForegroundColor = ConsoleColor.Yellow;
                Console.WriteLine("DIFFERENT");
            }

            Console.ResetColor();
        }
        finally
        {
            CryptographicOperations.ZeroMemory(original);
            CryptographicOperations.ZeroMemory(decrypted);
        }
    }

    private static void ShowUsage()
    {
        Console.WriteLine("ConfigEncryptor - .NET 10");
        Console.WriteLine();

        Console.WriteLine("Commands:");

        Console.WriteLine(
            "  encrypt <input.json> <output.enc>");

        Console.WriteLine(
            "  decrypt <input.enc> <output.json>");

        Console.WriteLine(
            "  validate <input.json>");

        Console.WriteLine(
            "  compare <input.json> <input.enc>");
    }
}