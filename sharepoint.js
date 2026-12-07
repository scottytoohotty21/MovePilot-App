// ============================================================
// MovePilot - Microsoft Graph / SharePoint integration
// ============================================================

const movePilotGraphConfig = {
    tenantId: "e4f4a44c-fb26-4282-bec3-6e3655e8abf0",
    clientId: "3b7ea1da-b246-4fdd-b698-667f35804682"
};
const movePilotGraphScopes = [
    "Sites.ReadWrite.All"
];
const movePilotMsal = new msal.PublicClientApplication({
    auth: {
        clientId: movePilotGraphConfig.clientId,
        authority:
            "https://login.microsoftonline.com/" +
            movePilotGraphConfig.tenantId,

        redirectUri: window.location.origin + window.location.pathname
    },

    cache: {
        cacheLocation: "sessionStorage",
        storeAuthStateInCookie: false
    }
});

// Initialise MSAL once when MovePilot loads.
let movePilotMsalInit = null;

function initialiseMovePilotMsal() {

    if (!movePilotMsalInit) {
        movePilotMsalInit = movePilotMsal.initialize();
    }

    return movePilotMsalInit;
}


// ------------------------------------------------------------
// TEST ONLY
//
// This proves that:
//   1. MSAL is loading
//   2. The Entra application ID is correct
//   3. The tenant ID is correct
//   4. The redirect URL is accepted
//   5. Microsoft 365 authentication works
//
// No SharePoint access is requested yet.
// ------------------------------------------------------------

async function testMicrosoftLogin() {

    await initialiseMovePilotMsal();

    try {

        console.log("Starting Microsoft login test...");

        const response = await movePilotMsal.loginPopup({
            scopes: [
                "openid",
                "profile"
            ]
        });

        if (!response.account) {
            throw new Error(
                "Microsoft login completed but no account was returned."
            );
        }

        movePilotMsal.setActiveAccount(response.account);

        console.log(
            "Microsoft login successful.",
            response.account
        );

        // alert(
        //     "Microsoft login successful.\n\n" +
        //     "Account: " +
        //     (response.account.username || "")
        // );

        return response.account;

    }
    catch (error) {

        console.error(
            "Microsoft login test failed:",
            error
        );

        alert(
            "Microsoft login failed.\n\n" +
            (error.message || error)
        );

        throw error;
    }
}


// Make testing easy from the browser console.
window.testMicrosoftLogin = testMicrosoftLogin;

async function getMovePilotGraphToken() {

    await initialiseMovePilotMsal();

    let account = movePilotMsal.getActiveAccount();

    if (!account) {
        const accounts = movePilotMsal.getAllAccounts();

        if (accounts.length > 0) {
            account = accounts[0];
            movePilotMsal.setActiveAccount(account);
        }
    }

    if (!account) {
        const loginResponse = await movePilotMsal.loginPopup({
            scopes: movePilotGraphScopes
        });

        account = loginResponse.account;
        movePilotMsal.setActiveAccount(account);
    }

    try {
        const response =
            await movePilotMsal.acquireTokenSilent({
                account: account,
                scopes: movePilotGraphScopes
            });

        return response.accessToken;
    }
    catch (error) {

        console.log(
            "Silent token acquisition failed; using popup.",
            error
        );

        const response =
            await movePilotMsal.acquireTokenPopup({
                account: account,
                scopes: movePilotGraphScopes
            });

        return response.accessToken;
    }
}

async function testGraphAccess() {

    try {
        console.log("Getting Microsoft Graph token...");

        const token = await getMovePilotGraphToken();

        console.log(
            "Graph token acquired successfully."
        );

        const response = await fetch(
            "https://graph.microsoft.com/v1.0/sites/root?$select=id,displayName,webUrl",
            {
                headers: {
                    Authorization: "Bearer " + token
                }
            }
        );

        const body = await response.text();

        if (!response.ok) {
            throw new Error(
                "Graph returned " +
                response.status +
                " " +
                response.statusText +
                "\n\n" +
                body
            );
        }

        const site = JSON.parse(body);

        console.log(
            "Microsoft Graph test successful:",
            site
        );

        // alert(
        //     "Microsoft Graph access successful.\n\n" +
        //     "Site: " +
        //     (site.displayName || "(no name)") +
        //     "\n\n" +
        //     "URL: " +
        //     (site.webUrl || "")
        // );

        return site;
    }
    catch (error) {

        console.error(
            "Microsoft Graph test failed:",
            error
        );

        alert(
            "Microsoft Graph test failed.\n\n" +
            (error.message || error)
        );

        throw error;
    }
}

window.testGraphAccess = testGraphAccess;

async function testSharePointDestination(destinationUrl) {

    try {
        const token = await getMovePilotGraphToken();

        const url = new URL(destinationUrl);

        // For the test destination:
        // hostname  = bishopsmove.sharepoint.com
        // sitePath  = /sites/crawl
        // folder    = Crawley BODSweb

        const parts = url.pathname
            .split("/")
            .filter(Boolean);

        if (
            parts.length < 2 ||
            parts[0].toLowerCase() !== "sites"
        ) {
            throw new Error(
                "Expected a SharePoint URL beneath /sites/."
            );
        }

        const sitePath =
            "/" + parts.slice(0, 2).join("/");

        const remainingPath =
            parts.slice(2)
                .map(decodeURIComponent)
                .join("/");

        console.log("Destination:", {
            host: url.hostname,
            sitePath: sitePath,
            remainingPath: remainingPath
        });

        // ----------------------------------------------------
        // 1. Resolve the SharePoint site
        // ----------------------------------------------------

        const siteResponse = await fetch(
            "https://graph.microsoft.com/v1.0/sites/" +
            url.hostname +
            ":" +
            sitePath +
            "?$select=id,displayName,webUrl",
            {
                headers: {
                    Authorization: "Bearer " + token
                }
            }
        );

        if (!siteResponse.ok) {
            throw new Error(
                "Unable to resolve SharePoint site: " +
                siteResponse.status +
                " " +
                await siteResponse.text()
            );
        }

        const site = await siteResponse.json();

        console.log(
            "SharePoint site resolved:",
            site
        );

        // ----------------------------------------------------
        // 2. Get document libraries on that site
        // ----------------------------------------------------

        const drivesResponse = await fetch(
            "https://graph.microsoft.com/v1.0/sites/" +
            encodeURIComponent(site.id) +
            "/drives?$select=id,name,webUrl,driveType",
            {
                headers: {
                    Authorization: "Bearer " + token
                }
            }
        );

        if (!drivesResponse.ok) {
            throw new Error(
                "Unable to list document libraries: " +
                drivesResponse.status +
                " " +
                await drivesResponse.text()
            );
        }

        const drives = await drivesResponse.json();

        console.log(
            "Document libraries:",
            drives.value
        );

        // ----------------------------------------------------
        // 3. See which drive/library contains our destination
        // ----------------------------------------------------

        let matchingDrive = null;
        let folderPath = "";

        for (const drive of drives.value) {

            const driveUrl =
                new URL(drive.webUrl);

            const drivePath =
                decodeURIComponent(
                    driveUrl.pathname
                ).replace(/\/+$/, "");

            const destinationPath =
                decodeURIComponent(
                    url.pathname
                ).replace(/\/+$/, "");

            const drivePathLower =
                drivePath.toLowerCase();

            const destinationPathLower =
                destinationPath.toLowerCase();

            if (
                destinationPathLower === drivePathLower ||
                destinationPathLower.startsWith(
                    drivePathLower + "/"
                )
            ) {
                matchingDrive = drive;

                folderPath =
                    destinationPath
                        .substring(drivePath.length)
                        .replace(/^\/+/, "");

                break;
            }
        }

        if (!matchingDrive) {

            console.table(
                drives.value.map(d => ({
                    name: d.name,
                    webUrl: d.webUrl,
                    id: d.id
                }))
            );

            throw new Error(
                "Could not determine which document library " +
                "contains the supplied destination. " +
                "The available libraries have been written " +
                "to the console."
            );
        }

        console.log(
            "Matched document library:",
            matchingDrive
        );

        console.log(
            "Folder within library:",
            folderPath || "(library root)"
        );

        // ----------------------------------------------------
        // 4. Verify destination folder exists
        // ----------------------------------------------------

        let destinationItem = null;

        if (folderPath) {

            const encodedFolderPath =
                folderPath
                    .split("/")
                    .map(encodeURIComponent)
                    .join("/");

            const folderResponse = await fetch(
                "https://graph.microsoft.com/v1.0/drives/" +
                encodeURIComponent(matchingDrive.id) +
                "/root:/" +
                encodedFolderPath +
                "?$select=id,name,webUrl,folder",
                {
                    headers: {
                        Authorization:
                            "Bearer " + token
                    }
                }
            );

            if (!folderResponse.ok) {
                throw new Error(
                    "The destination folder was not found: " +
                    folderResponse.status +
                    " " +
                    await folderResponse.text()
                );
            }

            destinationItem =
                await folderResponse.json();

            console.log(
                "Destination folder resolved:",
                destinationItem
            );
        }

        // alert(
        //     "SharePoint destination resolved successfully.\n\n" +
        //     "Site: " +
        //     site.displayName +
        //     "\n\n" +
        //     "Library: " +
        //     matchingDrive.name +
        //     "\n\n" +
        //     "Folder: " +
        //     (folderPath || "(library root)")
        // );

        return {
            site: site,
            drive: matchingDrive,
            folderPath: folderPath,
            folderItem: destinationItem
        };
    }
    catch (error) {

        console.error(
            "SharePoint destination test failed:",
            error
        );

        alert(
            "SharePoint destination test failed.\n\n" +
            (error.message || error)
        );

        throw error;
    }
}

window.testSharePointDestination =
    testSharePointDestination;
async function testSharePointColumns(destinationUrl) {

    try {
        // Reuse the destination resolution we've already proved works.
        const destination =
            await testSharePointDestination(destinationUrl);

        const token =
            await getMovePilotGraphToken();

        const siteId =
            destination.site.id;

        const libraryName =
            destination.drive.name;

        // Get the site's SharePoint lists/libraries.
        const listsResponse = await fetch(
            "https://graph.microsoft.com/v1.0/sites/" +
            encodeURIComponent(siteId) +
            "/lists?$select=id,displayName,webUrl",
            {
                headers: {
                    Authorization: "Bearer " + token
                }
            }
        );

        if (!listsResponse.ok) {
            throw new Error(
                "Unable to retrieve SharePoint lists: " +
                listsResponse.status +
                " " +
                await listsResponse.text()
            );
        }

        const lists =
            await listsResponse.json();

        const libraryList =
            lists.value.find(
                x =>
                    x.displayName.toLowerCase() ===
                    libraryName.toLowerCase()
            );

        if (!libraryList) {
            console.table(
                lists.value.map(x => ({
                    id: x.id,
                    displayName: x.displayName,
                    webUrl: x.webUrl
                }))
            );

            throw new Error(
                "Could not locate the SharePoint list " +
                "corresponding to document library '" +
                libraryName +
                "'."
            );
        }

        console.log(
            "SharePoint library list:",
            libraryList
        );

        // Get column definitions.
        const columnsResponse = await fetch(
            "https://graph.microsoft.com/v1.0/sites/" +
            encodeURIComponent(siteId) +
            "/lists/" +
            encodeURIComponent(libraryList.id) +
            "/columns",
            {
                headers: {
                    Authorization: "Bearer " + token
                }
            }
        );

        if (!columnsResponse.ok) {
            throw new Error(
                "Unable to retrieve library columns: " +
                columnsResponse.status +
                " " +
                await columnsResponse.text()
            );
        }

        const columns =
            await columnsResponse.json();

        const usefulColumns =
            columns.value.map(column => ({
                displayName: column.displayName,
                internalName: column.name,
                required: column.required,
                readOnly: column.readOnly,
                hidden: column.hidden,

                type:
                    column.text ? "text" :
                        column.number ? "number" :
                            column.choice ? "choice" :
                                column.dateTime ? "dateTime" :
                                    column.lookup ? "lookup" :
                                        column.personOrGroup ? "personOrGroup" :
                                            column.boolean ? "boolean" :
                                                column.currency ? "currency" :
                                                    column.hyperlinkOrPicture ? "hyperlink" :
                                                        "other"
            }));

        console.log(
            "SharePoint columns:"
        );

        console.table(usefulColumns);

        // alert(
        //     "SharePoint columns retrieved successfully.\n\n" +
        //     "Library: " +
        //     libraryList.displayName +
        //     "\n\n" +
        //     "Columns found: " +
        //     usefulColumns.length +
        //     "\n\n" +
        //     "See the browser console for the column names."
        // );

        return {
            list: libraryList,
            columns: usefulColumns
        };
    }
    catch (error) {

        console.error(
            "SharePoint column test failed:",
            error
        );

        alert(
            "SharePoint column test failed.\n\n" +
            (error.message || error)
        );

        throw error;
    }
}

window.testSharePointColumns =
    testSharePointColumns;
async function uploadMovePilotPdf(
    destinationUrl,
    fileName,
    pdfBlob,
    bodswebRef
) {
    try {
        if (!pdfBlob) {
            throw new Error("No PDF was supplied.");
        }

        if (!bodswebRef) {
            throw new Error(
                "BODSweb Ref is required."
            );
        }

        const destination =
            await testSharePointDestination(
                destinationUrl
            );

        const token =
            await getMovePilotGraphToken();

        const driveId =
            destination.drive.id;

        // --------------------------------------------------
        // Upload PDF
        // --------------------------------------------------

        const encodedFileName =
            encodeURIComponent(fileName);

        const uploadUrl =
            "https://graph.microsoft.com/v1.0/drives/" +
            encodeURIComponent(driveId) +
            "/root:/" +
            encodedFileName +
            ":/content";

        console.log(
            "Uploading PDF:",
            fileName
        );

        const uploadResponse =
            await fetch(
                uploadUrl,
                {
                    method: "PUT",

                    headers: {
                        Authorization:
                            "Bearer " + token,

                        "Content-Type":
                            "application/pdf"
                    },

                    body: pdfBlob
                }
            );

        if (!uploadResponse.ok) {
            throw new Error(
                "PDF upload failed: " +
                uploadResponse.status +
                " " +
                await uploadResponse.text()
            );
        }

        const driveItem =
            await uploadResponse.json();

        console.log(
            "PDF uploaded:",
            driveItem
        );

        // --------------------------------------------------
        // Get corresponding SharePoint list item
        // --------------------------------------------------

        const listItemResponse =
            await fetch(
                "https://graph.microsoft.com/v1.0/drives/" +
                encodeURIComponent(driveId) +
                "/items/" +
                encodeURIComponent(driveItem.id) +
                "/listItem?$select=id",
                {
                    headers: {
                        Authorization:
                            "Bearer " + token
                    }
                }
            );

        if (!listItemResponse.ok) {
            throw new Error(
                "PDF was uploaded, but the SharePoint " +
                "list item could not be retrieved: " +
                listItemResponse.status +
                " " +
                await listItemResponse.text()
            );
        }

        const listItem =
            await listItemResponse.json();

        // --------------------------------------------------
        // Locate the SharePoint list/library
        // --------------------------------------------------

        const listsResponse =
            await fetch(
                "https://graph.microsoft.com/v1.0/sites/" +
                encodeURIComponent(destination.site.id) +
                "/lists?$select=id,displayName",
                {
                    headers: {
                        Authorization:
                            "Bearer " + token
                    }
                }
            );

        if (!listsResponse.ok) {
            throw new Error(
                "Unable to identify SharePoint library list: " +
                listsResponse.status +
                " " +
                await listsResponse.text()
            );
        }

        const lists =
            await listsResponse.json();

        const libraryList =
            lists.value.find(
                list =>
                    list.displayName.toLowerCase() ===
                    destination.drive.name.toLowerCase()
            );

        if (!libraryList) {
            throw new Error(
                "Could not find SharePoint library list '" +
                destination.drive.name +
                "'."
            );
        }

        // --------------------------------------------------
        // Set SharePoint metadata
        // --------------------------------------------------

        const metadata = {
            BODSweb_x0020_Ref:
                String(bodswebRef),

            DocType:
                "Inventory"
        };

        console.log(
            "Setting metadata:",
            metadata
        );

        const metadataResponse =
            await fetch(
                "https://graph.microsoft.com/v1.0/sites/" +
                encodeURIComponent(destination.site.id) +
                "/lists/" +
                encodeURIComponent(libraryList.id) +
                "/items/" +
                encodeURIComponent(listItem.id) +
                "/fields",
                {
                    method: "PATCH",

                    headers: {
                        Authorization:
                            "Bearer " + token,

                        "Content-Type":
                            "application/json"
                    },

                    body:
                        JSON.stringify(metadata)
                }
            );

        if (!metadataResponse.ok) {
            throw new Error(
                "PDF uploaded, but metadata update failed: " +
                metadataResponse.status +
                " " +
                await metadataResponse.text()
            );
        }

        console.log(
            "SharePoint metadata updated successfully."
        );

        console.log(
            "Completed SharePoint upload:",
            driveItem.webUrl
        );

        return {
            success: true,
            fileName: fileName,
            webUrl: driveItem.webUrl,
            driveItemId: driveItem.id,
            listItemId: listItem.id
        };
    }
    catch (error) {

        console.error(
            "MovePilot SharePoint upload failed:",
            error
        );

        throw error;
    }
}

window.uploadMovePilotPdf =
    uploadMovePilotPdf;