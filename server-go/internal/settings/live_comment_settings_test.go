package settings

import (
	"encoding/json"
	"testing"

	"github.com/mxalbert1996/mirakc-ui/server-go/internal/api"
)

func TestIsValidChannelID(t *testing.T) {
	cases := []struct {
		source string
		value  string
		want   bool
	}{
		{"nicolive", "ch2646436", true},
		{"nicolive", "jk1", false},
		{"nx-jikkyo", "jk1", true},
		{"nx-jikkyo", "jk211", true},
		{"nx-jikkyo", "ch2646436", false},
		{"nicolive", "", false},
		{"nx-jikkyo", "jk", false},
	}
	for _, tc := range cases {
		if got := IsValidChannelID(tc.source, tc.value); got != tc.want {
			t.Errorf("IsValidChannelID(%q, %q) = %v, want %v", tc.source, tc.value, got, tc.want)
		}
	}
}

func TestParseLiveCommentMappingInput(t *testing.T) {
	in, err := ParseLiveCommentMappingInput([]byte(
		`{"channel":" 27 ","source":"nicolive","channelId":" ch2646436 "}`,
	))
	if err != nil {
		t.Fatalf("parse: %v", err)
	}
	want := LiveCommentMappingInput{
		Channel:   "27",
		Source:    api.LiveCommentMappingInputSourceNicolive,
		ChannelId: "ch2646436",
		Enabled:   true,
	}
	if in != want {
		t.Fatalf("got %+v, want %+v", in, want)
	}

	cases := []struct {
		body string
		want string
	}{
		{`{"channel":"  ","source":"nicolive","channelId":"ch1"}`, "channel: must be a non-empty string"},
		{`{"channel":"27","source":"nx-jikkyo","channelId":"ch1"}`, "channelId: invalid channel id for nx-jikkyo: ch1"},
		{`{}`, `Instance does not have required property "channel".`},
		{`not json`, "invalid JSON body"},
	}
	for _, tc := range cases {
		if _, err := ParseLiveCommentMappingInput([]byte(tc.body)); err == nil || err.Error() != tc.want {
			t.Errorf("ParseLiveCommentMappingInput(%s) error = %v, want %q", tc.body, err, tc.want)
		}
	}
}

func TestIsLiveCommentMapping(t *testing.T) {
	valid := `{"id":"0f9a1b2c-3d4e-4f60-8182-93a4b5c6d7e8","channel":"27","source":"nicolive","channelId":"ch2646436","enabled":true,"createdAt":1}`
	if !IsLiveCommentMapping(json.RawMessage(valid)) {
		t.Fatal("valid flat mapping rejected")
	}
	legacy := `{"id":"0f9a1b2c-3d4e-4f60-8182-93a4b5c6d7e8","channel":"27","assignments":[{"source":"nicolive","channelId":"ch2646436"}],"enabled":true,"createdAt":1}`
	if IsLiveCommentMapping(json.RawMessage(legacy)) {
		t.Fatal("legacy nested mapping must be rejected")
	}
}
