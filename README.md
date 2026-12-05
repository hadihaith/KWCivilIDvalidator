# Kuwait Civil ID Validator

A static Astro frontend for checking Kuwait Civil ID checksums and finding possible numbers by birth date.

## Run locally

Use Node.js 22.23.4 or a later supported LTS release.

```sh
npm ci
npm run dev
```

Run `npm run build` to create the static site in `dist/`. Use `npm run preview` to serve that build locally.

## Deploy to GitHub Pages

The [deploy workflow](.github/workflows/deploy.yml) builds the static site and publishes it on pushes to `main`. It can also run manually from the repository's Actions tab. In the repository's Pages settings, use **GitHub Actions** as the publishing source and `civilid.hadihaidar.tech` as the custom domain.

In the DNS zone for `hadihaidar.tech`, point the `civilid` CNAME to `hadihaith.github.io`. Enable HTTPS in Pages after GitHub provisions the certificate. [GitHub Pages custom domain setup](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)

## Civil ID tools

- **Validate ID** accepts Western, Arabic-Indic, and Eastern Arabic-Indic numerals and sends the normalized number to Django for a checksum verdict. Django saves matching IDs in a private Appwrite table.
- **Reverse lookup** sends a birth date to Django and shows all 12-digit candidates with that date prefix and a matching checksum. Browse the results or download the complete list as a text file. Dates start on January 1, 1900. The lookup computes results without using the Appwrite table.

The validation examples run in the browser. Both live tools require HTTPS on the deployed site.

For example, June 4, 2005 yields the prefix `3050604`. The `3` encodes 2000–2099, followed by `05` for the year, `06` for the month, and `04` for the day. A leading `2` encodes 1900–1999. Django tries every four-digit serial and appends its check digit when the calculation yields a single digit.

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

Django lives in the [backend repository](https://github.com/hadihaith/KWCivilIDvalidator_backend) and runs on Vercel. `POST /api/v1/validate/` returns the checksum verdict, breakdown, and storage status. `POST /api/v1/reverse/` returns the birth-date prefix and full candidate list. Set `PUBLIC_VALIDATION_API_URL` and `PUBLIC_REVERSE_API_URL` in Astro to use different endpoints for development.

## Reference

[Checksum](https://github.com/prakhar1989/hugo-blog/blob/master/content/articles/kuwait-civil-id-checksum.markdown) documents the Kuwait Civil ID formula and digit weights.
