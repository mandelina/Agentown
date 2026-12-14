//go:build !windows && !darwin

package main

import "errors"

func launchThread(string) error { return errors.New("unsupported device") }
