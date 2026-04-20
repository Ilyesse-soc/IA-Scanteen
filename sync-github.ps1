param(
  [string]$Message = "chore: sync project"
)

git add .
git commit -m $Message
git push origin main
