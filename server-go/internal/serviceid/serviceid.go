// Package serviceid parses mirakc composite service ids from path segments:
// unsigned decimal digits only, finite safe-integer range (matching the
// client's Number.isSafeInteger bound). Leading zeros are allowed.
package serviceid

import (
	"strconv"
	"strings"
)

const maxSafeInteger = int64(1)<<53 - 1

// Parse validates raw as decimal digits and returns the numeric id carried
// by it. Leading zeros are normalized away by the conversion.
func Parse(raw string) (int64, bool) {
	if raw == "" {
		return 0, false
	}
	for i := 0; i < len(raw); i++ {
		if raw[i] < '0' || raw[i] > '9' {
			return 0, false
		}
	}
	trimmed := strings.TrimLeft(raw, "0")
	if trimmed == "" {
		return 0, true
	}
	n, err := strconv.ParseInt(trimmed, 10, 64)
	if err != nil || n > maxSafeInteger {
		return 0, false
	}
	return n, true
}
