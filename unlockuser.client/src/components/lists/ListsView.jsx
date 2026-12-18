import { useState } from 'react';

// Installed
import {
  List, ListItem, IconButton, ListItemText, Typography,
  ListItemAvatar, Avatar, Checkbox
} from '@mui/material';
import { WysiwygSharp, ArrowForward, EditNote, VerifiedUser } from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';

// Components
import ListPanel from './ListPanel';

// Functions
import { Claim } from './../../functions/DecodedToken';


function ListsView({ list, grouped, group, multiple }) {

  const [selected, setSelected] = useState([]);
  const visible = Claim("openAccess") != null;

  const navigate = useNavigate();
  const loc = useLocation()

  const organized = list.reduce((label, item) => {
    if (!label[item[grouped]])
      label[item[grouped]] = [];

    label[item[grouped]].push(item);
    return label;
  }, {});

  function onClick(user) {
    if (!user)
      return;

    const linkParam = (user?.username ? user?.username : selected[0]) ?? user?.email;
    if (group === "overview")
      navigate(`view/user/${linkParam}`);
    else
      navigate(`/manage/${group}/user/${linkParam}`);
  }

  function onNavigate() {
    if (selected.length === 0)
      return;

    navigate(`/manage/${group}/school/${list[0].office}/class/${list[0].department}`, { state: { selected, list } })
  }

  function onSelected(value) {
    if (Array.isArray(value))
      setSelected(selected?.length == value?.length ? [] : value)
    else {
      if (selected.indexOf(value) > -1)
        setSelected(selected.filter(x => x !== value));
      else
        setSelected(previous => [...previous, value]);
    }
  }

  function onSecondaryClick(e, key) {
    e.stopPropagation();
    navigate(loc.pathname, { state: { key: key } });
  }

  return (
    <>
      {/* View panel */}
      {multiple && <ListPanel
        selected={selected}
        ids={list?.map(x => (x?.name ?? x?.username))} // Maybe username
        onSelected={onSelected}
        onClick={onNavigate} />}

      {Object.entries(organized).map(([name, items]) => {


        return <List key={name} className="w-100">
          <Typography variant="h6" sx={{ fontWeight: 600 }} gutterBottom>{(name && name !== "null") ? name : "Inte angiven"}</Typography>

          {/* Loop of list */}
          {items.map((item, index) => {
            const checked = selected?.includes(item?.username);

            return <ListItem key={index}
              className="loop-li"
              secondaryAction={
                <div className="d-row jc-start ai-center">
                  {item?.isLocked && <span className="unlock-span locked-account">Kontot är låst</span>}
                  {item.isModerator && visible && <VerifiedUser fontSize="small" color="success" sx={{ mr: 2}} />}
                  <IconButton onClick={() => onClick(item)}>
                    {group === "overview" ? <ArrowForward /> : <EditNote />}
                  </IconButton>
                </div>
              }>

              <ListItemAvatar>
                {multiple
                  ? <Checkbox
                    color="default"
                    checked={checked}
                    onChange={(e) => {
                      e.stopPropagation();
                      onSelected(item?.username)
                    }}
                    onClick={(e) => e.stopPropagation()}
                  />
                  : <Avatar sx={{ backgroundColor: "transparent !important" }}>
                    <WysiwygSharp color="success" />

                  </Avatar>}
              </ListItemAvatar>

              {/* Data */}
              <ListItemText
                primary={item?.primary}
                secondary={<span
                  dangerouslySetInnerHTML={{ __html: item?.secondary }}
                  {... (item?.secondaryKey ? { onClick: (e) => onSecondaryClick(e, item?.secondaryKey) } : null)}>
                </span>}
              />
            </ListItem>
          })}
        </List>
      })}
    </>
  )
}

export default ListsView;