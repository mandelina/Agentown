package main

import (
	"context"
	"os/exec"
	"time"
)

func launchThread(uri string) error {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	return exec.CommandContext(ctx, "/usr/bin/open", uri).Run()
}
