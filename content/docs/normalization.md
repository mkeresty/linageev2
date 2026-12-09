Normalization gives a name one standard spelling before an app tries to register or resolve it. For example, the name formatter turns `Linagee.og` into `linagee.og` and folds two equivalent Unicode representations of `café` into the same form. It can also reject characters and combinations that make a name harder to distinguish.

The rules come from the SDK's ENS normalization library, with Linagee-specific checks for a single `.og` label and its byte limit. Using the same formatter in different apps helps them derive the same Ethereum key. Linagee and ENS have separate registrars and resolution rules. [ENS normalization specification](https://ensips.ens.domains/ensip/15) · [JavaScript SDK](/docs/javascript)

## Which names the app accepts

| Input | Result |
| --- | --- |
| `linagee.og` | Already normalized. |
| `Linagee.og` | Normalizes to `linagee.og`. Reserve expects the standard spelling of the label. |
| `café.og` and `café.og` | Normalize to the same spelling, with a single precomposed `é`. |
| `🚀.og` | A valid emoji label. The rocket uses four UTF-8 bytes. |
| `two.parts.og` | Rejected by the SDK because current Linagee names use one label. |
| `name with space.og` | Rejected by the normalization library. |
| A label containing 17 copies of `é` | Exceeds 32 bytes because each `é` uses two UTF-8 bytes. |

The Reserve form trims surrounding whitespace and accepts the label with or without `.og`. If the label still needs normalization, enter its normalized form. Availability is a separate check on Ethereum. A well-formed name may already have an owner. [Reserve form](/reserve) · [Name owner guide](/docs/manage-names)

## From a name to an Ethereum key

1. Normalize the human-readable name and validate the `.og` suffix and single label.
2. Remove `.og` and encode the label as UTF-8. The label can use at most 32 bytes.
3. Pad the bytes with trailing zeroes to make the `bytes32` key used by the contracts.

For `linagee.og`, the label starts with `0x6c696e61676565`. The 32-byte key is:

```text
0x6c696e6167656500000000000000000000000000000000000000000000000000
```

Use `domainToBytes32(name)` in the JavaScript SDK for this conversion. `normalize(name)` formats the spelling. `isValidDomain(name)` checks whether the formatted name meets Linagee's rules and returns a tuple. `isNormalizedName(name)` checks whether the input itself already has the standard spelling. Some invalid Unicode inputs cause the formatter to throw, so handle errors when working with user input. Older SDK text-record helpers have a separate 31-byte limit. Use the direct resolver read with the encoded key for the full 32-byte range. [JavaScript and React examples](/docs/javascript)

## Historical names and exact bytes

The 2015 registrar stores exact bytes. It predates the modern normalization policy. Two different byte sequences can correspond to separate historic entries even when a modern formatter would turn them into the same spelling. A search result can therefore show an existing unnormalized label. For historical ownership or transfers, keep its original `domainBytecode`. An application that normalizes it automatically can end up selecting a different name.

The registrar, wrapper, and resolver use the same label key when referring to the same entry. Each stores a different part of the name's state. [Contract relationships](/docs/contracts)
