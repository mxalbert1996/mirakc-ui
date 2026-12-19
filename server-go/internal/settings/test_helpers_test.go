package settings

import "net/http"

type capturedRequest struct {
	method string
	url    string
	header http.Header
	body   map[string]any
}
