package model

type Orientation string

func (o Orientation) IsValid() bool {
	switch o {
	case MaleSearchingFemale, FemaleSearchingMale, MaleSearchingMale, FemaleSearchingFemale, MaleSearchingBoth, FemaleSearchingBoth:
		return true
	}
	return false
}

const (
	MaleSearchingFemale   Orientation = "mf"
	FemaleSearchingMale   Orientation = "fm"
	MaleSearchingMale     Orientation = "mm"
	FemaleSearchingFemale Orientation = "ff"
	MaleSearchingBoth     Orientation = "mb"
	FemaleSearchingBoth   Orientation = "fb"
	NotDisclosed          Orientation = "nd"
)
