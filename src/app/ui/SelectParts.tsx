import {
  components,
  type ClearIndicatorProps,
  type DropdownIndicatorProps,
  type GroupBase,
  type MultiValueRemoveProps,
} from 'react-select';

/*
 * react-select's built-in icon controls with hover tooltips. They are divs
 * driven by mouse events, so the title attribute is the tooltip.
 */

export function ClearIndicator<O, M extends boolean, G extends GroupBase<O>>(
  props: ClearIndicatorProps<O, M, G>,
) {
  const title = props.isMulti ? 'Clear all' : 'Clear';
  return <components.ClearIndicator {...props} innerProps={{ ...props.innerProps, title }} />;
}

export function DropdownIndicator<O, M extends boolean, G extends GroupBase<O>>(
  props: DropdownIndicatorProps<O, M, G>,
) {
  const title = props.selectProps.menuIsOpen ? 'Hide options' : 'Show options';
  return <components.DropdownIndicator {...props} innerProps={{ ...props.innerProps, title }} />;
}

export function MultiValueRemove<O, M extends boolean, G extends GroupBase<O>>(
  props: MultiValueRemoveProps<O, M, G>,
) {
  const label = props.selectProps.getOptionLabel(props.data);
  return (
    <components.MultiValueRemove
      {...props}
      innerProps={{ ...props.innerProps, title: `Remove ${label}` }}
    />
  );
}
