package user

type Audience string

const (
	MaleSearchingFemale   Audience = "mf"
	FemaleSearchingMale   Audience = "fm"
	MaleSearchingMale     Audience = "mm"
	FemaleSearchingFemale Audience = "ff"
	MaleSearchingBoth     Audience = "mb"
	FemaleSearchingBoth   Audience = "fb"
)
