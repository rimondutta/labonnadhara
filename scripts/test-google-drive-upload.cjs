
require("dotenv").config({ path: ".env" });

const fs = require("node:fs");
const path = require("node:path");
const { google } = require("googleapis");

const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15 MB

const MIME_TYPES = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
};

const requiredEnv = [
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_REFRESH_TOKEN",
    "GOOGLE_DRIVE_ROOT_FOLDER_ID",
];

async function testDriveUpload() {
    try {
        console.log("\n=== Google Drive Upload Test ===\n");

        // 1. Validate environment variables
        for (const key of requiredEnv) {
            if (!process.env[key]) {
                throw new Error(`Missing environment variable: ${key}`);
            }
        }

        // 2. Get image path from command line
        const inputPath = process.argv[2];

        if (!inputPath) {
            throw new Error(
                "Please provide an image path.\n" +
                "Example: node scripts/test-google-drive-upload.cjs public/placeholder.jpg"
            );
        }

        const filePath = path.resolve(process.cwd(), inputPath);

        if (!fs.existsSync(filePath)) {
            throw new Error(`File not found: ${filePath}`);
        }

        const extension = path.extname(filePath).toLowerCase();
        const mimeType = MIME_TYPES[extension];

        if (!mimeType) {
            throw new Error("Only JPG, JPEG, PNG and WebP images are supported.");
        }

        const stats = fs.statSync(filePath);

        if (stats.size === 0) {
            throw new Error("Selected image is empty.");
        }

        if (stats.size > MAX_FILE_SIZE) {
            throw new Error("Image exceeds the 15 MB size limit.");
        }

        const originalName = path.basename(filePath);

        console.log("Image:", originalName);
        console.log("Size:", (stats.size / 1024 / 1024).toFixed(2), "MB");

        // 3. Initialize Google OAuth
        const oauth2Client = new google.auth.OAuth2(
            process.env.GOOGLE_CLIENT_ID,
            process.env.GOOGLE_CLIENT_SECRET,
            process.env.GOOGLE_REDIRECT_URI
        );

        oauth2Client.setCredentials({
            refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
        });

        console.log("\nAuthenticating with Google...");

        const { token } = await oauth2Client.getAccessToken();

        if (!token) {
            throw new Error("Failed to obtain Google access token.");
        }

        console.log("OAuth authentication successful!");

        // 4. Initialize Google Drive
        const drive = google.drive({
            version: "v3",
            auth: oauth2Client,
        });

        const folderId = process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID;

        // 5. Verify destination folder access
        console.log("\nChecking destination folder...");

        const folderResponse = await drive.files.get({
            fileId: folderId,
            fields: "id,name,mimeType",
            supportsAllDrives: true,
        });

        if (folderResponse.data.mimeType !== "application/vnd.google-apps.folder") {
            throw new Error("The configured Drive ID is not a folder.");
        }

        console.log("Destination:", folderResponse.data.name);

        // 6. Upload image to Google Drive
        console.log("\nUploading image...");

        const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");

        const uploadResponse = await drive.files.create(
            {
                requestBody: {
                    name: `test-${Date.now()}-${safeName}`,
                    mimeType,
                    parents: [folderId],
                },
                media: {
                    mimeType,
                    body: fs.createReadStream(filePath),
                },
                fields: "id,name,mimeType,size,webViewLink,parents",
                supportsAllDrives: true,
            },
            {
                timeout: 60000,
            }
        );

        // 7. Success output
        console.log("\n=================================");
        console.log("GOOGLE DRIVE UPLOAD SUCCESSFUL!");
        console.log("=================================");

        console.log("File Name:", uploadResponse.data.name);
        console.log("File ID:", uploadResponse.data.id);
        console.log("File Type:", uploadResponse.data.mimeType);
        console.log("File Size:", uploadResponse.data.size, "bytes");
        console.log("Folder:", folderResponse.data.name);

        console.log("\nGoogle Drive File:");
        console.log(uploadResponse.data.webViewLink || "File uploaded successfully.");

        console.log("\n=================================");

    } catch (error) {
        console.error("\nGOOGLE DRIVE UPLOAD FAILED!");

        console.error(
            "Status:",
            error.response?.status || "Unknown"
        );

        console.error(
            "Error:",
            error.response?.data?.error?.message ||
            error.message
        );

        if (
            error.response?.status === 404 ||
            error.response?.status === 403
        ) {
            console.error(
                "\nCheck folder access and OAuth permissions. " +
                "The drive.file scope may not authorize an existing manually created folder."
            );
        }

        process.exitCode = 1;
    }
}

testDriveUpload();
