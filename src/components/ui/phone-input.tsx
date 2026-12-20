import * as React from 'react'
import { CheckIcon, ChevronsUpDownIcon } from 'lucide-react'
import * as RPNInput from 'react-phone-number-input'
import flags from 'react-phone-number-input/flags'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

export type PhoneInputProps = Omit<
  React.ComponentProps<'input'>,
  'onChange' | 'value' | 'ref'
> &
  Omit<RPNInput.Props<typeof RPNInput.default>, 'onChange'> & {
    onChange?: (value: RPNInput.Value | '') => void
  }

function PhoneInput({
  className,
  onChange,
  value,
  defaultCountry = 'NG',
  ...props
}: PhoneInputProps) {
  return (
    <RPNInput.default
      className={cn('flex', className)}
      flagComponent={FlagComponent}
      countrySelectComponent={CountrySelect}
      inputComponent={InputComponent}
      smartCaret={false}
      international
      defaultCountry={defaultCountry}
      value={value || undefined}
      onChange={(nextValue) => onChange?.(nextValue || '')}
      {...props}
    />
  )
}

const InputComponent = React.forwardRef<
  HTMLInputElement,
  React.ComponentProps<'input'>
>(({ className, ...props }, ref) => (
  <Input
    ref={ref}
    className={cn('rounded-s-none rounded-e-lg', className)}
    {...props}
  />
))
InputComponent.displayName = 'PhoneInputField'

type CountryEntry = { label: string; value: RPNInput.Country | undefined }

type CountrySelectProps = {
  disabled?: boolean
  value: RPNInput.Country
  options: CountryEntry[]
  onChange: (country: RPNInput.Country) => void
}

function CountrySelect({
  disabled,
  value: selectedCountry,
  options: countryList,
  onChange,
}: CountrySelectProps) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState('')

  const filteredCountries = React.useMemo(() => {
    const query = search.trim().toLowerCase()
    const valid = countryList.filter(
      (entry): entry is { label: string; value: RPNInput.Country } =>
        Boolean(entry.value),
    )
    if (!query) return valid
    return valid.filter(({ label, value }) => {
      const code = RPNInput.getCountryCallingCode(value)
      return (
        label.toLowerCase().includes(query) ||
        value.toLowerCase().includes(query) ||
        `+${code}`.includes(query)
      )
    })
  }, [countryList, search])

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (!nextOpen) setSearch('')
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="flex h-8 shrink-0 gap-1 rounded-s-lg rounded-e-none border-e-0 px-2.5 focus:z-10"
            disabled={disabled}
            aria-label="Select country"
          />
        }
      >
        <FlagComponent
          country={selectedCountry}
          countryName={selectedCountry}
        />
        <ChevronsUpDownIcon
          className={cn(
            '-me-1 size-3.5 opacity-50',
            disabled ? 'hidden' : 'opacity-100',
          )}
        />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        <div className="border-b p-2">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search country or dial code..."
            autoFocus
          />
        </div>
        <ScrollArea className="h-64">
          <div className="p-1">
            {filteredCountries.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No country found.
              </p>
            ) : (
              filteredCountries.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    onChange(value)
                    setOpen(false)
                    setSearch('')
                  }}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground',
                    value === selectedCountry && 'bg-accent/60',
                  )}
                >
                  <FlagComponent country={value} countryName={label} />
                  <span className="flex-1 truncate">{label}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    +{RPNInput.getCountryCallingCode(value)}
                  </span>
                  <CheckIcon
                    className={cn(
                      'size-3.5 shrink-0',
                      value === selectedCountry ? 'opacity-100' : 'opacity-0',
                    )}
                  />
                </button>
              ))
            )}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}

function FlagComponent({ country, countryName }: RPNInput.FlagProps) {
  const Flag = flags[country]
  return (
    <span className="flex h-4 w-6 shrink-0 overflow-hidden rounded-xs bg-foreground/15 [&_svg:not([class*='size-'])]:size-full">
      {Flag && <Flag title={countryName} />}
    </span>
  )
}

export { PhoneInput }
