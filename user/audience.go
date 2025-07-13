package user

type Orientation string

const (
	MaleSearchingFemale   Orientation = "mf"
	FemaleSearchingMale   Orientation = "fm"
	MaleSearchingMale     Orientation = "mm"
	FemaleSearchingFemale Orientation = "ff"
	MaleSearchingBoth     Orientation = "mb"
	FemaleSearchingBoth   Orientation = "fb"
)
