// Discord notification settings: request parsing, stored-shape
// normalization and URL validators.
package settings

import (
	"errors"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"time"
)

// httpClient is used for outbound Discord notification requests.
var httpClient = &http.Client{Timeout: 5 * time.Second}

var notificationSettingsInputSchema = &schema{
	types:  []string{"object"},
	closed: true,
	props: []schemaProp{
		{"discordWebhookUrl", &schema{types: []string{"string"}}},
		{"onSchedule", &schema{types: []string{"boolean"}}},
		{"onStart", &schema{types: []string{"boolean"}}},
		{"onEnd", &schema{types: []string{"boolean"}}},
		{"onFail", &schema{types: []string{"boolean"}}},
		{"onRemove", &schema{types: []string{"boolean"}}},
	},
}

var notificationTestDiscordInputSchema = &schema{
	types:    []string{"object"},
	required: []string{"webhookUrl"},
	props: []schemaProp{
		{"webhookUrl", &schema{types: []string{"string"}}},
	},
}

// NotificationEventKey identifies one notification event toggle (display
// order: schedule -> start -> end -> fail -> remove).
type NotificationEventKey int

const (
	EventOnSchedule NotificationEventKey = iota
	EventOnStart
	EventOnEnd
	EventOnFail
	EventOnRemove
)

// NotificationEventKeys lists the toggles in display order.
var NotificationEventKeys = []NotificationEventKey{
	EventOnSchedule, EventOnStart, EventOnEnd, EventOnFail, EventOnRemove,
}

// NotificationSettings is the stored and returned notification settings
// shape. Discord Incoming Webhook URL is returned in plaintext to the UI.
type NotificationSettings struct {
	DiscordWebhookURL string
	OnSchedule        bool
	OnStart           bool
	OnEnd             bool
	OnFail            bool
	OnRemove          bool
}

// DefaultNotificationSettings is the unsaved default (all notifications off).
var DefaultNotificationSettings = NotificationSettings{}

// Notification is the destination-agnostic payload accepted by the sender.
type Notification struct {
	Title   string
	Message string
	// Tags are kept for compatibility with the previous ntfy shape; Discord
	// ignores them.
	Tags []string
	// Color is the Discord embed color (decimal); nil omits it.
	Color *int
}

func (k NotificationEventKey) enabled(s NotificationSettings) bool {
	switch k {
	case EventOnSchedule:
		return s.OnSchedule
	case EventOnStart:
		return s.OnStart
	case EventOnEnd:
		return s.OnEnd
	case EventOnFail:
		return s.OnFail
	case EventOnRemove:
		return s.OnRemove
	}
	return false
}

// ParseNotificationSettingsInput validates a notification settings PUT
// body. All fields are optional and default to the empty string / false.
func ParseNotificationSettingsInput(raw []byte) (NotificationSettings, error) {
	value, err := decodeJSONValue(raw)
	if err != nil {
		return NotificationSettings{}, errors.New("invalid JSON body")
	}
	if msg, ok := validateAgainst(notificationSettingsInputSchema, value); !ok {
		return NotificationSettings{}, errors.New(msg)
	}
	obj := value.(*orderedObject)

	webhook := ""
	if v, present := obj.lookup("discordWebhookUrl"); present {
		webhook = strings.TrimSpace(v.(string))
	}
	if webhook != "" && !IsValidDiscordWebhookURL(webhook) {
		return NotificationSettings{}, errors.New("discordWebhookUrl: must be a Discord webhook URL")
	}

	settings := NotificationSettings{
		DiscordWebhookURL: webhook,
		OnSchedule:        boolOrDefault(obj, "onSchedule", false),
		OnStart:           boolOrDefault(obj, "onStart", false),
		OnEnd:             boolOrDefault(obj, "onEnd", false),
		OnFail:            boolOrDefault(obj, "onFail", false),
		OnRemove:          boolOrDefault(obj, "onRemove", false),
	}
	if anyEventEnabled(settings) && settings.DiscordWebhookURL == "" {
		return NotificationSettings{}, errors.New(
			"discordWebhookUrl: is required when notification is enabled",
		)
	}
	return settings, nil
}

// ParseNotificationTestDiscordInput validates POST /test/discord's body.
func ParseNotificationTestDiscordInput(raw []byte) (string, error) {
	value, err := decodeJSONValue(raw)
	if err != nil {
		return "", errors.New("invalid JSON body")
	}
	if msg, ok := validateAgainst(notificationTestDiscordInputSchema, value); !ok {
		return "", errors.New(msg)
	}
	obj := value.(*orderedObject)
	webhook := strings.TrimSpace(obj.values["webhookUrl"].(string))
	if !IsValidDiscordWebhookURL(webhook) {
		return "", errors.New("webhookUrl: must be a Discord webhook URL")
	}
	return webhook, nil
}

func anyEventEnabled(s NotificationSettings) bool {
	for _, key := range NotificationEventKeys {
		if key.enabled(s) {
			return true
		}
	}
	return false
}

// NormalizeNotificationSettings coerces a stored value into
// NotificationSettings: missing fields default to "" / false, unknown keys
// (including the removed ntfy url / token) are ignored. ok=false when a
// known field has the wrong type.
func NormalizeNotificationSettings(value any) (NotificationSettings, bool) {
	v, ok := coerceStoredValue(value)
	if !ok {
		return NotificationSettings{}, false
	}
	obj, ok := v.(*orderedObject)
	if !ok {
		return NotificationSettings{}, false
	}

	settings := DefaultNotificationSettings
	if d, present := obj.lookup("discordWebhookUrl"); present {
		discord, isString := d.(string)
		if !isString {
			return NotificationSettings{}, false
		}
		settings.DiscordWebhookURL = discord
	}
	for _, key := range []string{"onSchedule", "onStart", "onEnd", "onFail", "onRemove"} {
		v, present := obj.lookup(key)
		if !present {
			continue
		}
		b, isBool := v.(bool)
		if !isBool {
			return NotificationSettings{}, false
		}
		switch key {
		case "onSchedule":
			settings.OnSchedule = b
		case "onStart":
			settings.OnStart = b
		case "onEnd":
			settings.OnEnd = b
		case "onFail":
			settings.OnFail = b
		case "onRemove":
			settings.OnRemove = b
		}
	}
	return settings, true
}

// HasEnabledDestination reports whether the event's toggle is on and the
// configured Discord webhook URL is valid.
func HasEnabledDestination(s NotificationSettings, key NotificationEventKey) bool {
	return key.enabled(s) && IsValidDiscordWebhookURL(s.DiscordWebhookURL)
}

// ---------------------------------------------------------------------------
// URL helpers (WHATWG URL semantics, like the Deno implementation).

var discordWebhookPath = regexp.MustCompile(`^/api(/v\d+)?/webhooks/\d+/[\w-]+$`)

// IsValidDiscordWebhookURL loosely checks the Discord Incoming Webhook form:
// https, a discord(app).com host (ptb. / canary. subdomains included) and a
// path of /api[/vN]/webhooks/{id}/{token}.
func IsValidDiscordWebhookURL(rawURL string) bool {
	u, err := parseWebURL(rawURL)
	if err != nil || u.Scheme != "https" {
		return false
	}
	host := strings.ToLower(u.Hostname())
	hostOk := host == "discord.com" || host == "discordapp.com" ||
		strings.HasSuffix(host, ".discord.com") || strings.HasSuffix(host, ".discordapp.com")
	if !hostOk {
		return false
	}
	return discordWebhookPath.MatchString(strings.TrimSuffix(u.EscapedPath(), "/"))
}

// parseWebURL applies the WHATWG URL constructor basics that net/url alone
// does not: strips tabs/newlines and leading/trailing C0/space, requires a
// scheme and a non-empty host.
func parseWebURL(rawURL string) (*url.URL, error) {
	s := strings.Map(func(r rune) rune {
		if r == '\t' || r == '\n' || r == '\r' {
			return -1
		}
		return r
	}, rawURL)
	s = strings.TrimFunc(s, func(r rune) bool { return r <= ' ' })
	u, err := url.Parse(s)
	if err != nil {
		return nil, err
	}
	u.Scheme = strings.ToLower(u.Scheme)
	if u.Scheme == "" || u.Host == "" || strings.ContainsAny(u.Host, " ") {
		return nil, errors.New("invalid URL")
	}
	return u, nil
}
