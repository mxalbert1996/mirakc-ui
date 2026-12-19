// Live-comment mapping settings: input parsing, stored-record guard and
// per-source channel ID validation (one flat entry per channel + source).
package settings

import (
	"errors"
	"fmt"
	"strings"

	"github.com/mxalbert1996/mirakc-ui/server-go/internal/api"
)

var liveCommentMappingSchema = &schema{
	types:    []string{"object"},
	required: []string{"id", "channel", "source", "channelId", "enabled", "createdAt"},
	closed:   true,
	props: []schemaProp{
		{"id", &schema{types: []string{"string"}, format: "uuid"}},
		{"channel", &schema{types: []string{"string"}}},
		{"source", &schema{types: []string{"string"}, enum: []string{"nicolive", "nx-jikkyo"}}},
		{"channelId", &schema{types: []string{"string"}}},
		{"enabled", &schema{types: []string{"boolean"}}},
		{"createdAt", &schema{types: []string{"integer"}}},
	},
}

var liveCommentMappingInputSchema = &schema{
	types:    []string{"object"},
	required: []string{"channel", "source", "channelId"},
	closed:   true,
	props: []schemaProp{
		{"channel", &schema{types: []string{"string"}}},
		{"source", &schema{types: []string{"string"}, enum: []string{"nicolive", "nx-jikkyo"}}},
		{"channelId", &schema{types: []string{"string"}}},
		{"enabled", &schema{types: []string{"boolean"}}},
	},
}

// IsValidChannelID reports whether value matches the channel ID form of the
// source: nicolive is "ch" + digits, nx-jikkyo is "jk" + digits.
func IsValidChannelID(source string, value string) bool {
	switch source {
	case "nicolive":
		return matchesSourceChannelID("ch", value)
	case "nx-jikkyo":
		return matchesSourceChannelID("jk", value)
	}
	return false
}

func matchesSourceChannelID(prefix, value string) bool {
	return strings.HasPrefix(value, prefix) && isASCIIDigits(value[len(prefix):])
}

// LiveCommentMappingInput is the normalized mapping create/update body
// (id / createdAt excluded; enabled defaults to true).
type LiveCommentMappingInput struct {
	Channel   string
	Source    api.LiveCommentMappingInputSource
	ChannelId string
	Enabled   bool
}

// ParseLiveCommentMappingInput validates a mapping input against the
// OpenAPI schema and normalizes it: channel and channelId are trimmed,
// channel must be non-empty, source is required, and channelId must match
// the source's ID form.
func ParseLiveCommentMappingInput(raw []byte) (LiveCommentMappingInput, error) {
	value, err := decodeJSONValue(raw)
	if err != nil {
		return LiveCommentMappingInput{}, errors.New("invalid JSON body")
	}
	if msg, ok := validateAgainst(liveCommentMappingInputSchema, value); !ok {
		return LiveCommentMappingInput{}, errors.New(msg)
	}
	obj := value.(*orderedObject)

	channel := strings.TrimSpace(obj.values["channel"].(string))
	if channel == "" {
		return LiveCommentMappingInput{}, errors.New("channel: must be a non-empty string")
	}
	source := api.LiveCommentMappingInputSource(obj.values["source"].(string))
	channelID := strings.TrimSpace(obj.values["channelId"].(string))
	if !IsValidChannelID(string(source), channelID) {
		return LiveCommentMappingInput{}, fmt.Errorf(
			"channelId: invalid channel id for %s: %s", source, channelID,
		)
	}

	return LiveCommentMappingInput{
		Channel:   channel,
		Source:    source,
		ChannelId: channelID,
		Enabled:   boolOrDefault(obj, "enabled", true),
	}, nil
}

// IsLiveCommentMapping reports whether a stored value satisfies the mapping
// schema. Read-backs are lenient about unknown keys; old nested assignment
// records fail this check and are hidden from the list.
func IsLiveCommentMapping(value any) bool {
	v, ok := coerceStoredValue(value)
	if !ok {
		return false
	}
	var errs []validationError
	validateSchemaValue(v, relaxClosed(liveCommentMappingSchema), "#", &errs)
	return len(errs) == 0
}
