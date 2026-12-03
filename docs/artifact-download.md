# Remote artifact download

`GET /api/artifact/:name/download` downloads the current remote file for one existing sync artifact. `name` is the URL-encoded local artifact name. It does not generate content, upload, restore metadata, or modify local configuration.

A successful response is HTTP 200 with the raw file body, a MIME type inferred from the filename, and an attachment `Content-Disposition` containing an RFC 5987 UTF-8 filename. The browser API requests a Blob and saves it using the response filename.

Errors use the existing `{status: "failed", error: {code, type, message, details}}` envelope:

| Status | Code | Condition |
|---|---|---|
| 404 | `RESOURCE_NOT_FOUND` | The local artifact does not exist |
| 400 | `ARTIFACT_NOT_UPLOADED` | No remote URL exists or upload is disabled |
| 400 | `MISSING_SYNC_CREDENTIALS` | No remote storage token is configured |
| 502 | `FAILED_TO_DOWNLOAD_ARTIFACT` | The remote repository/file is missing or its request fails |

GitHub reads file content from the authenticated Gist API. Truncated files use the API-provided raw URL without forwarding the API token. GitLab reads the file and ref from snippet metadata, then uses its authenticated single-file API. Existing proxy and timeout settings apply. The request never accepts a remote URL from query parameters.

Protocol references: [GitHub Gists](https://docs.github.com/en/rest/gists/gists), [GitLab snippets](https://docs.gitlab.com/api/snippets/).
