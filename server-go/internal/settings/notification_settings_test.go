package settings

import (
	"testing"
)

func TestNormalizeNotificationSettings(t *testing.T) {
	stored := NotificationSettings{
		DiscordWebhookURL: "https://discord.com/api/webhooks/123/abc",
		OnSchedule:        true,
		OnStart:           true,
		OnEnd:             false,
		OnFail:            true,
		OnRemove:          false,
	}
	got, ok := NormalizeNotificationSettings([]byte(`{
		"discordWebhookUrl":"https://discord.com/api/webhooks/123/abc",
		"onSchedule":true,
		"onStart":true,
		"onEnd":false,
		"onFail":true,
		"onRemove":false
	}`))
	if !ok || got != stored {
		t.Fatalf("got %+v, ok=%v", got, ok)
	}

	got, ok = NormalizeNotificationSettings([]byte(`{
		"url":"https://ntfy.sh/x","token":"tk","onStart":true
	}`))
	want := NotificationSettings{OnStart: true}
	if !ok || got != want {
		t.Fatalf("legacy ntfy shape: got %+v, ok=%v, want %+v", got, ok, want)
	}

	for _, body := range []string{
		`null`,
		`"string"`,
		`{"onStart":"yes"}`,
		`{"discordWebhookUrl":1}`,
	} {
		if _, ok := NormalizeNotificationSettings([]byte(body)); ok {
			t.Errorf("NormalizeNotificationSettings(%s) ok, want invalid", body)
		}
	}
}

func TestParseNotificationSettingsInput(t *testing.T) {
	got, err := ParseNotificationSettingsInput([]byte(`{
		"discordWebhookUrl":" https://discord.com/api/webhooks/123/abc ",
		"onStart":true
	}`))
	if err != nil {
		t.Fatalf("parse: %v", err)
	}
	want := NotificationSettings{
		DiscordWebhookURL: "https://discord.com/api/webhooks/123/abc",
		OnStart:           true,
	}
	if got != want {
		t.Fatalf("got %+v, want %+v", got, want)
	}

	if got, err := ParseNotificationSettingsInput([]byte(`{}`)); err != nil || got != DefaultNotificationSettings {
		t.Fatalf("empty = %+v, %v", got, err)
	}

	cases := []struct {
		body string
		want string
	}{
		{`{"discordWebhookUrl":"https://example.com/hook"}`, "discordWebhookUrl: must be a Discord webhook URL"},
		{`{"onStart":true}`, "discordWebhookUrl: is required when notification is enabled"},
		{`not json`, "invalid JSON body"},
	}
	for _, tc := range cases {
		if _, err := ParseNotificationSettingsInput([]byte(tc.body)); err == nil || err.Error() != tc.want {
			t.Errorf("ParseNotificationSettingsInput(%s) error = %v, want %q", tc.body, err, tc.want)
		}
	}
}

func TestHasEnabledDestination(t *testing.T) {
	webhook := "https://discord.com/api/webhooks/123/abc"
	s := NotificationSettings{DiscordWebhookURL: webhook, OnStart: true}
	if !HasEnabledDestination(s, EventOnStart) {
		t.Error("valid destination + enabled toggle should notify")
	}
	if HasEnabledDestination(s, EventOnEnd) {
		t.Error("disabled toggle should not notify")
	}
	if HasEnabledDestination(NotificationSettings{OnStart: true}, EventOnStart) {
		t.Error("missing destination should not notify")
	}
}
