# Kuwait Civil ID Validator

A static Astro frontend for exploring the Kuwait Civil ID checksum and previewing a reverse lookup by date of birth.

## Run locally

Use Node.js 22.23.4 or a later supported LTS release.

```sh
npm ci
npm run dev
```

Run `npm run build` to create the static site in `dist/`. Use `npm run preview` to serve that build locally.

## Frontend preview

- **Validate ID** checks the input format and accepts Western, Arabic-Indic, and Eastern Arabic-Indic numerals. The worked examples show matching and mismatching checksums for synthetic inputs. Other numbers show that the live check is unavailable.
- **Reverse lookup** accepts a past or current birth date and shows a fixed set of masked sample rows.

The current preview keeps form values in memory in the browser. It sends no validation or lookup requests and saves no entries.

## How the Civil ID checksum works

A Kuwait Civil ID number has 12 digits. The last digit is a **check digit**. The first 11 digits determine what that last digit should be, which helps catch typing errors.

| Digit position from the left | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Weight | 2 | 1 | 6 | 3 | 7 | 9 | 10 | 5 | 8 | 4 | 2 |

1. **Make a weighted sum.** Multiply each of the first 11 digits by the weight in its column, then add the results.
2. **Calculate the expected check digit.** Divide the weighted sum by 11, keep the remainder, and subtract it from 11. If the result is 10 or 11, the checksum fails because the result cannot fit in one digit.
3. **Compare the two digits.** The checksum passes when the expected digit matches the 12th digit in the number you entered.

### Worked example

Take the synthetic example `000000000027`. The first 10 digits are zero, and the 11th is `2`. Its weight is `2`, so the weighted sum is `2 × 2 = 4`. Dividing 4 by 11 leaves a remainder of 4, so the expected check digit is `11 − 4 = 7`. The entered number ends in `7`, so it passes. Changing the ending to `8` would fail the check because the first 11 digits still produce `7`.

A passing checksum confirms that the digits follow the checksum rule. Confirming that a Civil ID was issued requires an official record.

## Backend handoff

Django will live in the [backend repository](https://github.com/hadihaith/KWCivilIDvalidator_backend) and is intended for PythonAnywhere. Connect the form handlers in `src/scripts/workspace.ts` once Django's API is defined. The live validation response can supply the checksum verdict and breakdown. The lookup response can supply the candidate results. Keep checksum processing, candidate search, and Supabase statistics integration in Django.

## Reference

[Checksum](https://github.com/prakhar1989/hugo-blog/blob/master/content/articles/kuwait-civil-id-checksum.markdown) documents the Kuwait Civil ID formula and digit weights.
