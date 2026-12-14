package main

import (
	"fmt"
	"strings"
	"testing"
	"time"
)

func TestInboxWindow(t *testing.T) {
	a := fixture(t)
	a.enable(route{"one", "two", "local"}, time.Now().Add(-time.Second))
	if err := send(a.home, "one", "two", "[인계 #A01] first task", false); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 200; i++ {
		if err := send(a.home, "three", "two", fmt.Sprint(i), false); err != nil {
			t.Fatal(err)
		}
	}
	a.tick(time.Now())
	finishJob(t, a)
	if a.Used != 1 {
		t.Errorf("expected first handoff to complete, processed %d, original present on sender side %v", a.Used, messages("one"))
	}
}
func TestRepeatAfterRestart(t *testing.T) {
	a := fixture(t)
	for i := 0; i < 2; i++ {
		a = &automation{home: a.home}
		if err := a.enable(route{"one", "two", "local"}, time.Now().Add(-time.Second)); err != nil {
			t.Fatal(err)
		}
		send(a.home, "one", "two", "[인계 #A01] repeated", false)
		a.tick(time.Now())
		finishJob(t, a)
		if a.Used != 1-i {
			t.Fatal(a.Used)
		}
	}
}
func TestComparison(t *testing.T) {
	a := Session{Files: []string{"a.go"}}
	b := Session{Files: []string{"b.go"}}
	if !strings.Contains(compareFiles(a, b), "겹침 없음") || !strings.Contains(compareFiles(a, Session{}), "판정 보류") {
		t.Fatal()
	}
}
func TestDuplicateSenderProjects(t *testing.T) {
	a := fixture(t)
	err := send(a.home, "one", "other", "ordinary message", true)
	if err == nil {
		t.Fatal("cross-project send")
	}
}
