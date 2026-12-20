import * as React from 'react'
import { CheckIcon, ChevronsUpDownIcon, XIcon } from 'lucide-react'
import { allCountries } from 'country-region-data'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

interface LocationParts {
  country: string
  region: string
}

function parseLocation(value: string): LocationParts {
  const trimmed = value.trim()
  if (!trimmed) return { country: '', region: '' }

  const parts = trimmed.split(',').map((part) => part.trim()).filter(Boolean)
  const last = parts[parts.length - 1] ?? ''
  const matchedCountry = allCountries.find(
    ([name]) => name.toLowerCase() === last.toLowerCase(),
  )

  if (!matchedCountry) {
    return { country: '', region: '' }
  }

  const candidateRegion = parts.slice(0, -1).join(', ')
  if (!candidateRegion) {
    return { country: matchedCountry[0], region: '' }
  }

  const matchedRegion = matchedCountry[2].find(
    ([name]) => name.toLowerCase() === candidateRegion.toLowerCase(),
  )
  return {
    country: matchedCountry[0],
    region: matchedRegion ? matchedRegion[0] : candidateRegion,
  }
}

function formatLocation(country: string, region: string): string {
  if (!country) return ''
  return region ? `${region}, ${country}` : country
}

interface SearchableOption {
  value: string
  label: string
  meta?: string
}

function SearchablePicker({
  id,
  value,
  options,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  disabled,
  ariaInvalid,
  onSelect,
}: {
  id?: string
  value: string
  options: SearchableOption[]
  placeholder: string
  searchPlaceholder: string
  emptyMessage: string
  disabled?: boolean
  ariaInvalid?: boolean
  onSelect: (nextValue: string) => void
}) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState('')

  const filtered = React.useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return options
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(query) ||
        option.value.toLowerCase().includes(query) ||
        Boolean(option.meta?.toLowerCase().includes(query)),
    )
  }, [options, search])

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
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-invalid={ariaInvalid}
            className={cn(
              'h-8 w-full justify-between px-2.5 font-normal',
              !value && 'text-muted-foreground',
            )}
          />
        }
      >
        <span className="truncate">{value || placeholder}</span>
        <ChevronsUpDownIcon className="size-3.5 shrink-0 opacity-60" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        <div className="border-b p-2">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={searchPlaceholder}
            autoFocus
          />
        </div>
        <ScrollArea className="h-64">
          <div className="p-1">
            {filtered.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {emptyMessage}
              </p>
            ) : (
              filtered.map((option) => (
                <button
                  key={`${option.value}-${option.meta ?? ''}`}
                  type="button"
                  onClick={() => {
                    onSelect(option.value)
                    setOpen(false)
                    setSearch('')
                  }}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground',
                    option.value === value && 'bg-accent/60',
                  )}
                >
                  <span className="flex-1 truncate">{option.label}</span>
                  {option.meta && (
                    <span className="text-xs text-muted-foreground">
                      {option.meta}
                    </span>
                  )}
                  <CheckIcon
                    className={cn(
                      'size-3.5 shrink-0',
                      option.value === value ? 'opacity-100' : 'opacity-0',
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

export interface LocationInputProps {
  id?: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  'aria-invalid'?: boolean
  className?: string
}

const COUNTRY_OPTIONS: SearchableOption[] = allCountries.map(
  ([name, shortCode]) => ({
    value: name,
    label: name,
    meta: shortCode,
  }),
)

/**
 * Country + State/Region picker backed by `country-region-data`.
 * Stores a single formatted string (e.g. "Lagos, Nigeria" or "Nigeria")
 * compatible with the existing `users.location` text field.
 */
export function LocationInput({
  id,
  value,
  onChange,
  disabled,
  'aria-invalid': ariaInvalid,
  className,
}: LocationInputProps) {
  const { country, region } = React.useMemo(
    () => parseLocation(value),
    [value],
  )

  const regionOptions = React.useMemo<SearchableOption[]>(() => {
    if (!country) return []
    const entry = allCountries.find(([name]) => name === country)
    if (!entry) return []
    return entry[2].map(([regionName, regionCode]) => ({
      value: regionName,
      label: regionName,
      meta: regionCode,
    }))
  }, [country])

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
        <SearchablePicker
          id={id}
          value={country}
          options={COUNTRY_OPTIONS}
          placeholder="Select country"
          searchPlaceholder="Search country..."
          emptyMessage="No country found."
          disabled={disabled}
          ariaInvalid={ariaInvalid}
          onSelect={(nextCountry) => onChange(formatLocation(nextCountry, ''))}
        />
        <SearchablePicker
          value={region}
          options={regionOptions}
          placeholder={country ? 'Select state / region' : 'Pick a country first'}
          searchPlaceholder="Search state or region..."
          emptyMessage="No region found."
          disabled={disabled || !country || regionOptions.length === 0}
          ariaInvalid={ariaInvalid}
          onSelect={(nextRegion) =>
            onChange(formatLocation(country, nextRegion))
          }
        />
      </div>
      {value && !disabled && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => onChange('')}
          aria-label="Clear location"
        >
          <XIcon className="size-4" />
        </Button>
      )}
    </div>
  )
}
